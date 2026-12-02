import SwiftUI

struct JournalView: View {
    @EnvironmentObject private var store: AppDataStore
    @State private var bodyText = ""
    @State private var mood = 3
    @State private var loadedDay: String?
    private let today = AppDataStore.day()

    var body: some View {
        NavigationStack {
            FeatureContainer(title: "Дневник") {
                VStack(spacing: 14) {
                    LiferaCard {
                        VStack(alignment: .leading, spacing: 12) {
                            Text("Как прошёл ваш день?").font(.headline)
                            HStack {
                                ForEach(1...5, id: \.self) { value in
                                    Button(moodIcon(value)) { mood = value }.font(.title2).frame(maxWidth: .infinity).opacity(mood == value ? 1 : 0.38)
                                }
                            }
                            TextEditor(text: $bodyText).frame(minHeight: 170).scrollContentBackground(.hidden).padding(8).background(.background.opacity(0.36), in: RoundedRectangle(cornerRadius: 16))
                            Button("Сохранить запись") { Task { await store.saveJournal(body: bodyText, mood: mood, day: today) } }
                                .buttonStyle(LiferaPrimaryButtonStyle()).disabled(bodyText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                        }
                    }
                    ForEach(store.snapshot.journal.filter { $0.occurredOn != today }.prefix(12)) { entry in
                        LiferaCard {
                            HStack(alignment: .top) {
                                Text(moodIcon(Int(entry.mood ?? 3))).font(.title2)
                                VStack(alignment: .leading, spacing: 5) {
                                    Text(entry.occurredOn).font(.caption).foregroundStyle(.secondary)
                                    Text(entry.body ?? "").lineLimit(5)
                                }
                            }
                        }
                    }
                }
            }
            .onAppear { loadToday() }
            .onChange(of: store.snapshot.journal) { _, _ in loadToday() }
        }
    }
    private func loadToday() { guard loadedDay != today else { return }; if let entry = store.snapshot.journal.first(where: { $0.occurredOn == today }) { bodyText = entry.body ?? ""; mood = Int(entry.mood ?? 3) }; loadedDay = today }
    private func moodIcon(_ value: Int) -> String { ["", "😞", "😕", "😐", "🙂", "😄"][min(max(value, 1), 5)] }
}
