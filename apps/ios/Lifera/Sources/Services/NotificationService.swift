import Foundation
#if os(iOS)
import UserNotifications
#endif

actor NotificationService {
    static let shared = NotificationService()

    func requestPermission() async -> Bool {
#if os(iOS)
        return (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])) ?? false
#else
        return false
#endif
    }

    func reschedule(_ habit: DailyHabit) async {
#if os(iOS)
        let center = UNUserNotificationCenter.current()
        let identifiers = (1...7).map { "habit-\(habit.id.uuidString)-\($0)" }
        center.removePendingNotificationRequests(withIdentifiers: identifiers)
        guard !habit.isArchived,
              let reminder = habit.reminderTime,
              let hour = Int(reminder.prefix(2)),
              let minute = Int(reminder.dropFirst(3).prefix(2)) else { return }

        for storedWeekday in habit.weekdays {
            let calendarWeekday = storedWeekday == 0 ? 1 : storedWeekday + 1
            let content = UNMutableNotificationContent()
            content.title = habit.title
            content.body = "Время уделить внимание привычке"
            content.sound = .default
            content.categoryIdentifier = "LIFERA_HABIT"
            var components = DateComponents()
            components.hour = hour
            components.minute = minute
            components.weekday = calendarWeekday
            let trigger = UNCalendarNotificationTrigger(dateMatching: components, repeats: true)
            let request = UNNotificationRequest(
                identifier: "habit-\(habit.id.uuidString)-\(calendarWeekday)",
                content: content,
                trigger: trigger
            )
            try? await center.add(request)
        }
#endif
    }
}
