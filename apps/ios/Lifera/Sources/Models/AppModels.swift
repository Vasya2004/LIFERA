import Foundation

struct Profile: Codable, Sendable {
    let id: UUID
    var displayName: String?
    enum CodingKeys: String, CodingKey { case id; case displayName = "display_name" }
}

struct DailyHabit: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    let userId: UUID?
    var title: String
    var description: String?
    var icon: String?
    var color: String?
    var weekdays: [Int]
    var reminderTime: String?
    var sortOrder: Int
    var isArchived: Bool
    var createdAt: Date?
    enum CodingKeys: String, CodingKey {
        case id, title, description, icon, color, weekdays
        case userId = "user_id"; case reminderTime = "reminder_time"; case sortOrder = "sort_order"
        case isArchived = "is_archived"; case createdAt = "created_at"
    }
}

struct DailyHabitLog: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    let habitId: UUID
    let logDate: String
    var note: String?
    enum CodingKeys: String, CodingKey { case id, note; case habitId = "habit_id"; case logDate = "log_date" }
}

struct HealthMetric: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    let day: String
    let metric: String
    let value: Double
    let unit: String?
    let source: String
}

struct Workout: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    let performedOn: String
    let kind: String
    var title: String?
    var durationMin: Double?
    var distanceKm: Double?
    var kcal: Double?
    var avgHR: Double?
    let source: String
    var externalID: String?
    enum CodingKeys: String, CodingKey {
        case id, kind, title, kcal, source
        case performedOn = "performed_on"; case durationMin = "duration_min"
        case distanceKm = "distance_km"; case avgHR = "avg_hr"; case externalID = "external_id"
    }
}

struct JournalEntry: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    let occurredOn: String
    var title: String?
    var body: String?
    var mood: Double?
    enum CodingKeys: String, CodingKey { case id, title, body; case occurredOn = "occurred_on"; case mood = "value" }
}

struct Goal: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    var title: String
    var description: String?
    var area: String
    var status: String
    var targetDate: String?
    var currentValue: Double?
    var targetValue: Double?
    enum CodingKeys: String, CodingKey {
        case id, title, description, area, status
        case targetDate = "target_date"; case currentValue = "current_value"; case targetValue = "target_value"
    }
}

struct Achievement: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    let goalId: UUID?
    var title: String
    var description: String?
    var area: String
    var achievedOn: String
    enum CodingKeys: String, CodingKey { case id, title, description, area; case goalId = "goal_id"; case achievedOn = "achieved_on" }
}

struct Skill: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    var title: String
    var description: String?
    var status: String
    var level: Int?
    var targetLevel: Int?
    enum CodingKeys: String, CodingKey { case id, title, description, status, level; case targetLevel = "target_level" }
}

struct WishlistItem: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    var title: String
    var url: String?
    var price: Double?
    var currency: String
    var category: String?
    var priority: Int
    var status: String
    var note: String?
}

struct ArchiveItem: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    var type: String
    var title: String
    var creator: String?
    var body: String?
    var status: String?
    var rating: Double?
    var tags: [String]
}

struct CapitalAccount: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    var name: String
    var type: String
    var currency: String
    var balance: Double
}

struct ImpressionItem: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    var title: String
    var type: String?
    var status: String?
    var rating: Double?
}

struct MediaEntry: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    var title: String
    var type: String
    var rating: Double?
    var coverURL: String?
    var note: String?
    enum CodingKeys: String, CodingKey { case id, title, type, rating, note; case coverURL = "cover_url" }
}

struct TravelEntry: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    var title: String
    var country: String?
    var city: String?
    var rating: Double?
}

struct ActivityEntry: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    var title: String
    var category: String?
    var rating: Double?
}

struct ThingEntry: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    var title: String
    var category: String?
    var brand: String?
    var rating: Double?
}

struct CapitalMovement: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    let accountId: UUID
    var type: String
    var amount: Double
    var note: String?
    var occurredAt: String
    enum CodingKeys: String, CodingKey { case id, type, amount, note; case accountId = "account_id"; case occurredAt = "occurred_at" }
}

struct CapitalHolding: Codable, Identifiable, Hashable, Sendable {
    let id: UUID
    var ticker: String
    var name: String?
    var quantity: Double
    var purchasePrice: Double
    var currentPrice: Double
    var currency: String
    enum CodingKeys: String, CodingKey { case id, ticker, name, quantity, currency; case purchasePrice = "purchase_price"; case currentPrice = "current_price" }
}

struct AppSnapshot: Codable, Sendable {
    var habits: [DailyHabit] = []
    var logs: [DailyHabitLog] = []
    var metrics: [HealthMetric] = []
    var workouts: [Workout] = []
    var journal: [JournalEntry] = []
    var goals: [Goal] = []
    var achievements: [Achievement] = []
    var skills: [Skill] = []
    var wishlist: [WishlistItem] = []
    var archive: [ArchiveItem] = []
    var accounts: [CapitalAccount] = []
    var movements: [CapitalMovement] = []
    var holdings: [CapitalHolding] = []
    var media: [MediaEntry] = []
    var travel: [TravelEntry] = []
    var activities: [ActivityEntry] = []
    var things: [ThingEntry] = []
}
