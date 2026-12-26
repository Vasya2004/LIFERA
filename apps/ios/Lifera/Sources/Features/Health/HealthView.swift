import SwiftUI

struct HealthView: View {
    @EnvironmentObject private var store: AppDataStore
    @State private var importing = false

    private let cards: [(String, String, String)] = [
        ("steps", "Шаги", "figure.walk"), ("sleep_hours", "Сон", "moon.stars"),
        ("resting_hr", "Пульс покоя", "heart"), ("hrv", "HRV", "waveform.path.ecg"),
        ("active_kcal", "Активность", "flame"), ("weight", "Вес", "scalemass"),
    ]

    var body: some View {
        NavigationStack {
            FeatureContainer(title: "Здоровье") {
                VStack(spacing: 12) {
                    Button {
                        importing = true
                        Task { await store.importHealthKit(); importing = false }
                    } label: {
                        Label(importing ? "Синхронизация…" : "Синхронизировать Apple Health", systemImage: "heart.fill")
                    }
                    .buttonStyle(LiferaPrimaryButtonStyle()).disabled(importing)

                    LazyVGrid(columns: [.init(.flexible()), .init(.flexible())], spacing: 12) {
                        ForEach(cards, id: \.0) { metric, title, icon in
                            LiferaCard {
                                VStack(alignment: .leading, spacing: 10) {
                                    Image(systemName: icon).foregroundStyle(LiferaTheme.orange)
                                    Text(latest(metric)?.value.formatted(.number.precision(.fractionLength(metric == "sleep_hours" ? 1 : 0))) ?? "—").font(.title2.weight(.medium))
                                    Text(title).font(.caption).foregroundStyle(.secondary)
                                    Text(latest(metric)?.unit ?? "").font(.caption2).foregroundStyle(.secondary)
                                }
                            }
                        }
                    }

                    LiferaCard {
                        VStack(alignment: .leading, spacing: 10) {
                            Label("Тренировки", systemImage: "figure.run").font(.headline)
                            if store.snapshot.workouts.isEmpty {
                                Text("За последние 90 дней тренировок нет.").font(.subheadline).foregroundStyle(.secondary)
                            } else {
                                ForEach(store.snapshot.workouts.prefix(8)) { workout in
                                    HStack(spacing: 10) {
                                        Image(systemName: workoutIcon(workout.kind)).foregroundStyle(LiferaTheme.orange).frame(width: 24)
                                        VStack(alignment: .leading, spacing: 2) {
                                            Text(workout.title ?? workoutTitle(workout.kind)).font(.subheadline.weight(.medium))
                                            Text(workout.performedOn).font(.caption).foregroundStyle(.secondary)
                                        }
                                        Spacer()
                                        if let minutes = workout.durationMin { Text("\(Int(minutes.rounded())) мин").font(.subheadline) }
                                    }
                                    if workout.id != store.snapshot.workouts.prefix(8).last?.id { Divider() }
                                }
                            }
                        }
                    }

                    LiferaCard {
                        VStack(alignment: .leading, spacing: 10) {
                            Label("Последние показатели", systemImage: "chart.xyaxis.line").font(.headline)
                            ForEach(store.snapshot.metrics.prefix(12)) { metric in
                                HStack {
                                    Text(label(metric.metric))
                                    Spacer()
                                    Text("\(metric.value.formatted(.number.precision(.fractionLength(0...2)))) \(metric.unit ?? "")")
                                }.font(.subheadline)
                                Divider()
                            }
                        }
                    }
                }
            }
            .refreshable { await store.refresh() }
        }
    }
    private func latest(_ name: String) -> HealthMetric? { store.snapshot.metrics.first { $0.metric == name } }
    private func label(_ name: String) -> String { cards.first { $0.0 == name }?.1 ?? name.replacingOccurrences(of: "_", with: " ").capitalized }
    private func workoutTitle(_ kind: String) -> String {
        ["run": "Бег", "walk": "Ходьба", "strength": "Силовая", "cycling": "Велосипед", "swim": "Плавание"][kind] ?? "Тренировка"
    }
    private func workoutIcon(_ kind: String) -> String {
        ["run": "figure.run", "walk": "figure.walk", "strength": "dumbbell", "cycling": "bicycle", "swim": "figure.pool.swim"][kind] ?? "figure.mixed.cardio"
    }
}
