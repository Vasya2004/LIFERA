import SwiftUI

struct HomeView: View {
    @EnvironmentObject private var store: AppDataStore
    private var today: String { AppDataStore.day() }

    var body: some View {
        NavigationStack {
            FeatureContainer(title: "Сегодня") {
                VStack(spacing: 12) {
                    HStack {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(greeting).font(.title2.weight(.semibold))
                            Text(Date.now.formatted(.dateTime.weekday(.wide).day().month(.wide)))
                                .font(.subheadline).foregroundStyle(.secondary)
                        }
                        Spacer()
                        LiferaMark(size: 48)
                    }
                    .padding(.bottom, 6)

                    HStack(spacing: 12) {
                        metricCard("Привычки", value: "\(doneToday)/\(store.snapshot.habits.count)", icon: "checkmark.circle")
                        metricCard("Шаги", value: latest("steps"), icon: "figure.walk")
                    }
                    HStack(spacing: 12) {
                        metricCard("Цели", value: "\(store.snapshot.goals.filter { $0.status == "active" }.count)", icon: "target")
                        metricCard("Навыки", value: "\(store.snapshot.skills.filter { $0.status == "active" }.count)", icon: "graduationcap")
                    }

                    LiferaCard {
                        VStack(alignment: .leading, spacing: 12) {
                            Label("В фокусе", systemImage: "sparkles").font(.headline)
                            if let goal = store.snapshot.goals.first(where: { $0.status == "active" }) {
                                Text(goal.title).font(.title3.weight(.medium))
                                ProgressView(value: progress(goal)).tint(LiferaTheme.orange)
                            } else {
                                Text("Добавьте первую активную цель").foregroundStyle(.secondary)
                            }
                        }
                    }

                    if let error = store.errorMessage {
                        Text(error).font(.footnote).foregroundStyle(.secondary).frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
            }
            .refreshable { await store.refresh() }
        }
    }

    private var greeting: String {
        let hour = Calendar.current.component(.hour, from: .now)
        return hour < 12 ? "Доброе утро" : hour < 18 ? "Добрый день" : "Добрый вечер"
    }
    private var doneToday: Int { Set(store.snapshot.logs.filter { $0.logDate == today }.map(\.habitId)).count }
    private func latest(_ metric: String) -> String {
        guard let value = store.snapshot.metrics.first(where: { $0.metric == metric })?.value else { return "—" }
        return value.formatted(.number.precision(.fractionLength(0)))
    }
    private func progress(_ goal: Goal) -> Double {
        guard let current = goal.currentValue, let target = goal.targetValue, target != 0 else { return 0 }
        return min(max(current / target, 0), 1)
    }
    private func metricCard(_ title: String, value: String, icon: String) -> some View {
        LiferaCard {
            VStack(alignment: .leading, spacing: 10) {
                Image(systemName: icon).foregroundStyle(LiferaTheme.orange)
                Text(value).font(.title2.weight(.medium))
                Text(title).font(.caption).foregroundStyle(.secondary)
            }
        }
    }
}
