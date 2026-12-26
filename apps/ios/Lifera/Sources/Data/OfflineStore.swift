import Foundation
import SwiftData
import Supabase

@Model
final class CachedPayload {
    @Attribute(.unique) var key: String
    var payload: Data
    var updatedAt: Date

    init(key: String, payload: Data, updatedAt: Date = .now) {
        self.key = key
        self.payload = payload
        self.updatedAt = updatedAt
    }
}

@Model
final class PendingMutation {
    @Attribute(.unique) var id: UUID
    var table: String
    var operation: String
    var recordID: String
    var payload: Data
    var createdAt: Date
    var attempts: Int
    var lastError: String?

    init(
        id: UUID = UUID(),
        table: String,
        operation: String,
        recordID: String,
        payload: Data = Data("{}".utf8)
    ) {
        self.id = id
        self.table = table
        self.operation = operation
        self.recordID = recordID
        self.payload = payload
        self.createdAt = .now
        self.attempts = 0
    }
}

enum JSONValue: Codable, Sendable {
    case string(String), number(Double), bool(Bool), object([String: JSONValue]), array([JSONValue]), null

    init(from decoder: Decoder) throws {
        let value = try decoder.singleValueContainer()
        if value.decodeNil() { self = .null }
        else if let item = try? value.decode(Bool.self) { self = .bool(item) }
        else if let item = try? value.decode(Double.self) { self = .number(item) }
        else if let item = try? value.decode(String.self) { self = .string(item) }
        else if let item = try? value.decode([String: JSONValue].self) { self = .object(item) }
        else { self = .array(try value.decode([JSONValue].self)) }
    }

    func encode(to encoder: Encoder) throws {
        var value = encoder.singleValueContainer()
        switch self {
        case .string(let item): try value.encode(item)
        case .number(let item): try value.encode(item)
        case .bool(let item): try value.encode(item)
        case .object(let item): try value.encode(item)
        case .array(let item): try value.encode(item)
        case .null: try value.encodeNil()
        }
    }
}

@MainActor
final class OfflineStore {
    private let context: ModelContext
    private let encoder = JSONEncoder()
    private let decoder = JSONDecoder()

    init(context: ModelContext) {
        self.context = context
        encoder.dateEncodingStrategy = .iso8601
        decoder.dateDecodingStrategy = .iso8601
    }

    func cached<T: Decodable>(_ type: T.Type, key: String) -> T? {
        let descriptor = FetchDescriptor<CachedPayload>(predicate: #Predicate { $0.key == key })
        guard let value = try? context.fetch(descriptor).first else { return nil }
        return try? decoder.decode(type, from: value.payload)
    }

    func save<T: Encodable>(_ value: T, key: String) {
        guard let data = try? encoder.encode(value) else { return }
        let descriptor = FetchDescriptor<CachedPayload>(predicate: #Predicate { $0.key == key })
        if let cached = try? context.fetch(descriptor).first {
            cached.payload = data
            cached.updatedAt = .now
        } else {
            context.insert(CachedPayload(key: key, payload: data))
        }
        try? context.save()
    }

    func enqueue<T: Encodable>(_ value: T, table: String, operation: String, recordID: UUID) {
        guard let data = try? encoder.encode(value) else { return }
        context.insert(PendingMutation(table: table, operation: operation, recordID: recordID.uuidString, payload: data))
        try? context.save()
    }

    func clear() {
        try? context.delete(model: CachedPayload.self)
        try? context.delete(model: PendingMutation.self)
        try? context.save()
    }

    var pendingCount: Int {
        (try? context.fetchCount(FetchDescriptor<PendingMutation>())) ?? 0
    }

    func flush() async {
        let descriptor = FetchDescriptor<PendingMutation>(sortBy: [SortDescriptor(\.createdAt)])
        guard let mutations = try? context.fetch(descriptor) else { return }
        for mutation in mutations {
            do {
                let body = try decoder.decode([String: JSONValue].self, from: mutation.payload)
                switch mutation.operation {
                case "insert": try await supabase.from(mutation.table).insert(body).execute()
                case "update": try await supabase.from(mutation.table).update(body).eq("id", value: mutation.recordID).execute()
                case "delete": try await supabase.from(mutation.table).delete().eq("id", value: mutation.recordID).execute()
                default: break
                }
                context.delete(mutation)
                try? context.save()
            } catch {
                mutation.attempts += 1
                mutation.lastError = error.localizedDescription
                try? context.save()
                break
            }
        }
    }
}
