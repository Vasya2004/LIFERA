import Foundation
import SwiftData
import Supabase

@MainActor
final class AppDataStore: ObservableObject {
    @Published private(set) var snapshot = AppSnapshot()
    @Published private(set) var isRefreshing = false
    @Published var errorMessage: String?
    @Published private(set) var pendingCount = 0

    private var offline: OfflineStore?
    private let cacheKey = "app.snapshot.v1"

    func configure(context: ModelContext) {
        guard offline == nil else { return }
        let store = OfflineStore(context: context)
        offline = store
        if let cached = store.cached(AppSnapshot.self, key: cacheKey) { snapshot = cached }
        pendingCount = store.pendingCount
    }

    func refresh() async {
        guard !isRefreshing else { return }
        isRefreshing = true
        defer { isRefreshing = false }
        do {
            await offline?.flush()
            async let habits: [DailyHabit] = supabase.from("daily_habits").select().eq("is_archived", value: false).order("sort_order").execute().value
            async let logs: [DailyHabitLog] = supabase.from("daily_habit_logs").select("id,habit_id,log_date,note").gte("log_date", value: Self.day(daysAgo: 365)).execute().value
            async let metrics: [HealthMetric] = supabase.from("health_metrics").select("id,day,metric,value,unit,source").gte("day", value: Self.day(daysAgo: 90)).order("day", ascending: false).execute().value
            async let workouts: [Workout] = supabase.from("workouts").select("id,performed_on,kind,title,duration_min,distance_km,kcal,avg_hr,source,external_id").gte("performed_on", value: Self.day(daysAgo: 90)).order("performed_on", ascending: false).execute().value
            async let journal: [JournalEntry] = supabase.from("events").select("id,occurred_on,title,body,value").eq("kind", value: "daily").order("occurred_on", ascending: false).execute().value
            async let goals: [Goal] = supabase.from("goals").select().order("sort_order").execute().value
            async let achievements: [Achievement] = supabase.from("achievements").select().order("achieved_on", ascending: false).execute().value
            async let skills: [Skill] = supabase.from("skills").select().order("created_at", ascending: false).execute().value
            async let wishlist: [WishlistItem] = supabase.from("wishlist_items").select().order("created_at", ascending: false).execute().value
            async let archive: [ArchiveItem] = supabase.from("archive_items").select().order("created_at", ascending: false).execute().value
            async let accounts: [CapitalAccount] = supabase.from("wealthera_accounts").select().order("sort_order").execute().value
            async let movements: [CapitalMovement] = supabase.from("wealthera_movements").select().order("occurred_at", ascending: false).limit(100).execute().value
            async let holdings: [CapitalHolding] = supabase.from("wealthera_holdings").select().order("created_at", ascending: false).execute().value
            async let media: [MediaEntry] = supabase.from("media_entries").select().order("created_at", ascending: false).execute().value
            async let travel: [TravelEntry] = supabase.from("travel_entries").select().order("created_at", ascending: false).execute().value
            async let activities: [ActivityEntry] = supabase.from("activity_entries").select().order("created_at", ascending: false).execute().value
            async let things: [ThingEntry] = supabase.from("thing_entries").select().order("created_at", ascending: false).execute().value

            snapshot = try await AppSnapshot(
                habits: habits, logs: logs, metrics: metrics, workouts: workouts, journal: journal,
                goals: goals, achievements: achievements, skills: skills,
                wishlist: wishlist, archive: archive, accounts: accounts,
                movements: movements, holdings: holdings, media: media,
                travel: travel, activities: activities, things: things
            )
            offline?.save(snapshot, key: cacheKey)
            pendingCount = offline?.pendingCount ?? 0
            errorMessage = nil
        } catch {
            errorMessage = "Не удалось обновить данные. Показана сохранённая версия."
        }
    }

    func toggleHabit(_ habit: DailyHabit, on day: String) async {
        if let existing = snapshot.logs.first(where: { $0.habitId == habit.id && $0.logDate == day }) {
            snapshot.logs.removeAll { $0.id == existing.id }
            do { try await supabase.from("daily_habit_logs").delete().eq("id", value: existing.id).execute() }
            catch { offline?.enqueue(["id": existing.id.uuidString], table: "daily_habit_logs", operation: "delete", recordID: existing.id) }
        } else {
            let id = UUID()
            let row = DailyHabitLog(id: id, habitId: habit.id, logDate: day, note: nil)
            snapshot.logs.append(row)
            let payload = ["id": id.uuidString, "habit_id": habit.id.uuidString, "log_date": day]
            do { try await supabase.from("daily_habit_logs").insert(payload).execute() }
            catch { offline?.enqueue(payload, table: "daily_habit_logs", operation: "insert", recordID: id) }
        }
        persistLocal()
    }

    func addHabit(title: String, reminder: Date?) async {
        guard let user = try? await supabase.auth.user() else { return }
        let id = UUID()
        let time = reminder.map { Self.timeFormatter.string(from: $0) }
        let habit = DailyHabit(id: id, userId: user.id, title: title, description: nil, icon: nil, color: "orange", weekdays: [0,1,2,3,4,5,6], reminderTime: time, sortOrder: snapshot.habits.count, isArchived: false, createdAt: .now)
        snapshot.habits.append(habit)
        let payload: [String: JSONValue] = [
            "id": .string(id.uuidString), "user_id": .string(user.id.uuidString), "title": .string(title),
            "weekdays": .array((0...6).map { .number(Double($0)) }), "sort_order": .number(Double(snapshot.habits.count - 1)),
            "is_archived": .bool(false), "reminder_time": time.map(JSONValue.string) ?? .null,
        ]
        do { try await supabase.from("daily_habits").insert(payload).execute() }
        catch { offline?.enqueue(payload, table: "daily_habits", operation: "insert", recordID: id) }
        if reminder != nil { _ = await NotificationService.shared.requestPermission(); await NotificationService.shared.reschedule(habit) }
        persistLocal()
    }

    func saveJournal(body: String, mood: Int, day: String) async {
        guard let user = try? await supabase.auth.user() else { return }
        if let index = snapshot.journal.firstIndex(where: { $0.occurredOn == day }) {
            snapshot.journal[index].body = body; snapshot.journal[index].mood = Double(mood)
            let entry = snapshot.journal[index]
            let payload: [String: JSONValue] = ["body": .string(body), "value": .number(Double(mood))]
            do { try await supabase.from("events").update(payload).eq("id", value: entry.id).execute() }
            catch { offline?.enqueue(payload, table: "events", operation: "update", recordID: entry.id) }
        } else {
            let id = UUID()
            snapshot.journal.insert(JournalEntry(id: id, occurredOn: day, title: nil, body: body, mood: Double(mood)), at: 0)
            let payload: [String: JSONValue] = [
                "id": .string(id.uuidString), "user_id": .string(user.id.uuidString), "kind": .string("daily"),
                "occurred_on": .string(day), "body": .string(body), "value": .number(Double(mood)),
            ]
            do { try await supabase.from("events").insert(payload).execute() }
            catch { offline?.enqueue(payload, table: "events", operation: "insert", recordID: id) }
        }
        persistLocal()
    }

    func importHealthKit() async {
        do {
            try await HealthKitService.shared.requestAuthorization()
            let values = try await HealthKitService.shared.readDailyValues()
            let workouts = try await HealthKitService.shared.readWorkouts()
            guard let user = try? await supabase.auth.user() else { return }
            for value in values {
                let payload: [String: JSONValue] = [
                    "user_id": .string(user.id.uuidString), "day": .string(value.day), "metric": .string(value.metric),
                    "value": .number(value.value), "unit": .string(value.unit), "source": .string("apple_health"),
                ]
                try await supabase.from("health_metrics").upsert(payload, onConflict: "user_id,day,metric,source").execute()
            }
            for workout in workouts {
                let payload: [String: JSONValue] = [
                    "user_id": .string(user.id.uuidString), "source": .string("apple_health"),
                    "external_id": .string(workout.externalID), "performed_on": .string(workout.performedOn),
                    "kind": .string(workout.kind), "title": workout.title.map(JSONValue.string) ?? .null,
                    "duration_min": .number(workout.durationMin),
                    "distance_km": workout.distanceKm.map(JSONValue.number) ?? .null,
                    "kcal": workout.kcal.map(JSONValue.number) ?? .null,
                ]
                try await supabase.from("workouts").upsert(payload, onConflict: "user_id,source,external_id").execute()
            }
            await refresh()
        } catch {
            errorMessage = "HealthKit не удалось синхронизировать: \(error.localizedDescription)"
        }
    }

    func addGoal(title: String) async {
        guard let user = try? await supabase.auth.user() else { return }
        let id = UUID(); let row = Goal(id: id, title: title, description: nil, area: "other", status: "active", targetDate: nil, currentValue: nil, targetValue: nil)
        snapshot.goals.append(row)
        await insert(["id": .string(id.uuidString), "user_id": .string(user.id.uuidString), "title": .string(title), "area": .string("other"), "status": .string("active")], table: "goals", id: id)
    }

    func achieveGoal(_ goal: Goal) async {
        struct Parameters: Encodable { let p_goal_id: UUID; let p_achieved_on: String }
        do {
            try await supabase.rpc(
                "lifera_achieve_goal",
                params: Parameters(p_goal_id: goal.id, p_achieved_on: Self.day())
            ).execute()
            await refresh()
        } catch {
            errorMessage = "Завершение цели требует подключения к интернету."
        }
    }

    func reopenGoal(from achievement: Achievement) async {
        guard let goalID = achievement.goalId else { return }
        struct Parameters: Encodable { let p_goal_id: UUID }
        do {
            try await supabase.rpc("lifera_reopen_goal", params: Parameters(p_goal_id: goalID)).execute()
            await refresh()
        } catch {
            errorMessage = "Возврат цели требует подключения к интернету."
        }
    }

    func addSkill(title: String) async {
        guard let user = try? await supabase.auth.user() else { return }
        let id = UUID(); snapshot.skills.insert(Skill(id: id, title: title, description: nil, status: "active", level: nil, targetLevel: nil), at: 0)
        await insert(["id": .string(id.uuidString), "user_id": .string(user.id.uuidString), "title": .string(title), "status": .string("active")], table: "skills", id: id)
    }

    func addWishlist(title: String) async {
        guard let user = try? await supabase.auth.user() else { return }
        let id = UUID(); snapshot.wishlist.insert(WishlistItem(id: id, title: title, url: nil, price: nil, currency: "RUB", category: nil, priority: 2, status: "wanted", note: nil), at: 0)
        await insert(["id": .string(id.uuidString), "user_id": .string(user.id.uuidString), "title": .string(title), "currency": .string("RUB"), "priority": .number(2), "status": .string("wanted")], table: "wishlist_items", id: id)
    }

    func addArchive(title: String, type: String = "note") async {
        guard let user = try? await supabase.auth.user() else { return }
        let id = UUID(); snapshot.archive.insert(ArchiveItem(id: id, type: type, title: title, creator: nil, body: nil, status: type == "note" ? nil : "planned", rating: nil, tags: []), at: 0)
        await insert(["id": .string(id.uuidString), "user_id": .string(user.id.uuidString), "title": .string(title), "type": .string(type), "tags": .array([])], table: "archive_items", id: id)
    }

    private func insert(_ payload: [String: JSONValue], table: String, id: UUID) async {
        do { try await supabase.from(table).insert(payload).execute() }
        catch { offline?.enqueue(payload, table: table, operation: "insert", recordID: id) }
        persistLocal()
    }

    func clearLocalData() { offline?.clear(); snapshot = AppSnapshot(); pendingCount = 0 }

    private func persistLocal() { offline?.save(snapshot, key: cacheKey); pendingCount = offline?.pendingCount ?? 0 }

    static func day(daysAgo: Int = 0) -> String {
        dayFormatter.string(from: Calendar.current.date(byAdding: .day, value: -daysAgo, to: .now)!)
    }
    private static let dayFormatter: DateFormatter = { let value = DateFormatter(); value.locale = Locale(identifier: "en_US_POSIX"); value.dateFormat = "yyyy-MM-dd"; return value }()
    private static let timeFormatter: DateFormatter = { let value = DateFormatter(); value.locale = Locale(identifier: "en_US_POSIX"); value.dateFormat = "HH:mm:ss"; return value }()
}
