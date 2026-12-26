import SwiftUI

struct HabitsView: View {
    @EnvironmentObject private var store: AppDataStore
    @State private var addOpen = false
    private let today = AppDataStore.day()

    var body: some View {
        NavigationStack {
            FeatureContainer(title: "Привычки") {
                VStack(spacing: 12) {
                    LiferaCard {
                        HStack {
                            VStack(alignment: .leading) {
                                Text("Сегодня").font(.headline)
                                Text("\(doneCount) из \(store.snapshot.habits.count) выполнено").foregroundStyle(.secondary)
                            }
                            Spacer()
                            ZStack {
                                Circle().stroke(.secondary.opacity(0.2), lineWidth: 7)
                                Circle().trim(from: 0, to: fraction).stroke(LiferaTheme.orange, style: StrokeStyle(lineWidth: 7, lineCap: .round)).rotationEffect(.degrees(-90))
                                Text("\(Int(fraction * 100))%").font(.caption.bold())
                            }.frame(width: 58, height: 58)
                        }
                    }

                    if store.snapshot.habits.isEmpty {
                        EmptyFeatureView(icon: "checklist", title: "Привычек пока нет", message: "Добавьте действие, которое хотите повторять каждый день.")
                    } else {
                        ForEach(store.snapshot.habits) { habit in
                            Button { Task { await store.toggleHabit(habit, on: today) } } label: {
                                LiferaCard {
                                    HStack(spacing: 14) {
                                        Image(systemName: isDone(habit) ? "checkmark.circle.fill" : "circle")
                                            .font(.title2).foregroundStyle(isDone(habit) ? LiferaTheme.orange : .secondary)
                                        VStack(alignment: .leading, spacing: 3) {
                                            Text(habit.title).foregroundStyle(.primary).font(.headline)
                                            Text(scheduleText(habit)).foregroundStyle(.secondary).font(.caption)
                                        }
                                        Spacer()
                                        if habit.reminderTime != nil { Image(systemName: "bell").font(.caption).foregroundStyle(.secondary) }
                                    }
                                }
                            }.buttonStyle(.plain)
                        }
                    }
                }
            }
            .toolbar { Button { addOpen = true } label: { Image(systemName: "plus") } }
            .sheet(isPresented: $addOpen) { AddHabitSheet() }
            .refreshable { await store.refresh() }
        }
    }
    private var doneCount: Int { store.snapshot.habits.filter(isDone).count }
    private var fraction: Double { store.snapshot.habits.isEmpty ? 0 : Double(doneCount) / Double(store.snapshot.habits.count) }
    private func isDone(_ habit: DailyHabit) -> Bool { store.snapshot.logs.contains { $0.habitId == habit.id && $0.logDate == today } }
    private func scheduleText(_ habit: DailyHabit) -> String { habit.weekdays.count == 7 ? "Каждый день" : "\(habit.weekdays.count) дн. в неделю" }
}

private struct AddHabitSheet: View {
    @EnvironmentObject private var store: AppDataStore
    @Environment(\.dismiss) private var dismiss
    @State private var title = ""
    @State private var reminderEnabled = false
    @State private var reminder = Date.now

    var body: some View {
        NavigationStack {
            Form {
                TextField("Название привычки", text: $title)
                Toggle("Напоминать", isOn: $reminderEnabled)
                if reminderEnabled { DatePicker("Время", selection: $reminder, displayedComponents: .hourAndMinute) }
            }
            .navigationTitle("Новая привычка")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Отмена") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Добавить") { Task { await store.addHabit(title: title, reminder: reminderEnabled ? reminder : nil); dismiss() } }.disabled(title.trimmingCharacters(in: .whitespaces).isEmpty)
                }
            }
        }
    }
}
