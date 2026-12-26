import Foundation
import SwiftData
import XCTest
@testable import Lifera

final class ModelsTests: XCTestCase {
    func testLifeAreaDecodesSupabaseColumnNames() throws {
        let json = """
        {
          "id": "00000000-0000-0000-0000-000000000001",
          "name": "Здоровье",
          "icon": "heart",
          "color": "#ef4444",
          "kind": "health",
          "sort_order": 2,
          "created_at": "2026-10-12T00:00:00Z"
        }
        """.data(using: .utf8)!
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601

        let area = try decoder.decode(LifeArea.self, from: json)

        XCTAssertEqual(area.name, "Здоровье")
        XCTAssertEqual(area.sortOrder, 2)
    }

    func testNewItemEncodesDatabaseForeignKey() throws {
        let id = UUID(uuidString: "00000000-0000-0000-0000-000000000002")!
        let data = try JSONEncoder().encode(NewItem(title: "Сон", lifeAreaId: id))
        let object = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])

        XCTAssertEqual(object["life_area_id"] as? String, id.uuidString.uppercased())
    }

    func testDailyHabitDecodesSupabaseFields() throws {
        let json = """
        {
          "id":"00000000-0000-0000-0000-000000000003",
          "user_id":"00000000-0000-0000-0000-000000000004",
          "title":"Вода","description":null,"icon":null,"color":"orange",
          "weekdays":[0,1,2,3,4,5,6],"reminder_time":"09:30:00",
          "sort_order":0,"is_archived":false,"created_at":"2026-10-14T00:00:00Z"
        }
        """.data(using: .utf8)!
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
        let habit = try decoder.decode(DailyHabit.self, from: json)
        XCTAssertEqual(habit.title, "Вода")
        XCTAssertEqual(habit.weekdays.count, 7)
        XCTAssertEqual(habit.reminderTime, "09:30:00")
    }

    func testJSONValueRoundTripPreservesMutationPayload() throws {
        let payload: [String: JSONValue] = [
            "title": .string("Запись"), "priority": .number(2), "active": .bool(true),
            "tags": .array([.string("личное")]), "note": .null,
        ]
        let data = try JSONEncoder().encode(payload)
        let decoded = try JSONDecoder().decode([String: JSONValue].self, from: data)
        XCTAssertEqual(decoded.count, payload.count)
        if case .string(let title) = decoded["title"] { XCTAssertEqual(title, "Запись") } else { XCTFail("title lost") }
    }

    func testWorkoutDecodesHealthKitIdentity() throws {
        let json = """
        {"id":"00000000-0000-0000-0000-000000000005","performed_on":"2026-10-14","kind":"run","title":null,"duration_min":42.5,"distance_km":7.1,"kcal":510,"avg_hr":148,"source":"apple_health","external_id":"healthkit-uuid"}
        """.data(using: .utf8)!
        let workout = try JSONDecoder().decode(Workout.self, from: json)
        XCTAssertEqual(workout.kind, "run")
        XCTAssertEqual(workout.externalID, "healthkit-uuid")
        XCTAssertEqual(workout.durationMin, 42.5)
    }

    @MainActor
    func testOfflineStoreReturnsCachedSnapshot() throws {
        let configuration = ModelConfiguration(isStoredInMemoryOnly: true)
        let container = try ModelContainer(for: CachedPayload.self, PendingMutation.self, configurations: configuration)
        let store = OfflineStore(context: container.mainContext)
        let snapshot = AppSnapshot(goals: [Goal(id: UUID(), title: "Тест", description: nil, area: "other", status: "active", targetDate: nil, currentValue: nil, targetValue: nil)])
        store.save(snapshot, key: "snapshot")
        let restored = store.cached(AppSnapshot.self, key: "snapshot")
        XCTAssertEqual(restored?.goals.first?.title, "Тест")
    }
}
