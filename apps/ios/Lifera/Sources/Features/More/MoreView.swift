import SwiftUI

enum MoreDestination: String, CaseIterable, Identifiable {
    case goals = "Цели", achievements = "Достижения", skills = "Навыки", impressions = "Впечатления"
    case wishlist = "Вишлист", capital = "Капитал", archive = "Архив", areas = "Области жизни", settings = "Настройки"
    var id: String { rawValue }
    var icon: String {
        switch self {
        case .goals: "target"; case .achievements: "trophy"; case .skills: "graduationcap"
        case .impressions: "sparkles"; case .wishlist: "gift"; case .capital: "wallet.bifold"
        case .archive: "books.vertical"; case .areas: "square.grid.2x2"; case .settings: "gearshape"
        }
    }
}

struct MoreView: View {
    var body: some View {
        NavigationStack {
            ZStack {
                LiferaBackground()
                ScrollView {
                    LazyVGrid(columns: [.init(.flexible()), .init(.flexible())], spacing: 12) {
                        ForEach(MoreDestination.allCases) { item in
                            NavigationLink(value: item) {
                                LiferaCard {
                                    VStack(alignment: .leading, spacing: 18) {
                                        Image(systemName: item.icon).font(.title2).foregroundStyle(LiferaTheme.orange)
                                        Text(item.rawValue).font(.headline).foregroundStyle(.primary)
                                    }
                                }
                            }.buttonStyle(.plain)
                        }
                    }.padding(16)
                }
            }
            .navigationTitle("Ещё")
            .navigationDestination(for: MoreDestination.self) { destination in
                switch destination {
                case .goals: GoalsListView()
                case .achievements: AchievementsListView()
                case .skills: SkillsListView()
                case .wishlist: WishlistListView()
                case .archive: ArchiveListView()
                case .capital: CapitalView()
                case .areas: AreasListView()
                case .impressions: ImpressionsHubView()
                case .settings: NativeSettingsView()
                }
            }
        }
    }
}

private struct GoalsListView: View {
    @EnvironmentObject var store: AppDataStore
    @State private var adding = false
    var body: some View { FeatureContainer(title: "Цели") { VStack(spacing: 12) { if store.snapshot.goals.isEmpty { EmptyFeatureView(icon: "target", title: "Целей пока нет", message: "Добавьте первую цель.") }; ForEach(store.snapshot.goals) { goal in LiferaCard { VStack(alignment: .leading, spacing: 8) { Text(goal.title).font(.headline); Text(goal.status == "active" ? "В работе" : goal.status).font(.caption).foregroundStyle(.secondary); if let current = goal.currentValue, let target = goal.targetValue { ProgressView(value: min(current / max(target, 1), 1)).tint(LiferaTheme.orange) }; if goal.status == "active" { Button("Завершить цель") { Task { await store.achieveGoal(goal) } }.font(.subheadline.weight(.medium)).foregroundStyle(LiferaTheme.orange) } } } } } }.toolbar { Button { adding = true } label: { Image(systemName: "plus") } }.sheet(isPresented: $adding) { QuickTitleSheet(title: "Новая цель") { await store.addGoal(title: $0) } } }
}
private struct AchievementsListView: View {
    @EnvironmentObject var store: AppDataStore
    var body: some View { FeatureContainer(title: "Достижения") { VStack(spacing: 12) { if store.snapshot.achievements.isEmpty { EmptyFeatureView(icon: "trophy", title: "Достижений пока нет", message: "Завершённые цели появятся здесь.") }; ForEach(store.snapshot.achievements) { item in LiferaCard { VStack(alignment: .leading, spacing: 8) { Label { VStack(alignment: .leading) { Text(item.title).font(.headline); Text(item.achievedOn).font(.caption).foregroundStyle(.secondary) } } icon: { Image(systemName: "medal.fill").foregroundStyle(LiferaTheme.orange) }; if item.goalId != nil { Button("Вернуть в цели") { Task { await store.reopenGoal(from: item) } }.font(.subheadline.weight(.medium)).foregroundStyle(LiferaTheme.orange) } } } } } } }
}
private struct SkillsListView: View {
    @EnvironmentObject var store: AppDataStore
    @State private var adding = false
    var body: some View { FeatureContainer(title: "Навыки") { VStack(spacing: 12) { if store.snapshot.skills.isEmpty { EmptyFeatureView(icon: "graduationcap", title: "Навыков пока нет", message: "Добавьте первый навык.") }; ForEach(store.snapshot.skills) { item in LiferaCard { VStack(alignment: .leading, spacing: 8) { Text(item.title).font(.headline); Text(item.status).font(.caption).foregroundStyle(.secondary); if let level = item.level { ProgressView(value: Double(level), total: 10).tint(LiferaTheme.orange) } } } } } }.toolbar { Button { adding = true } label: { Image(systemName: "plus") } }.sheet(isPresented: $adding) { QuickTitleSheet(title: "Новый навык") { await store.addSkill(title: $0) } } }
}
private struct WishlistListView: View {
    @EnvironmentObject var store: AppDataStore
    @State private var adding = false
    var body: some View { FeatureContainer(title: "Вишлист") { VStack(spacing: 12) { if store.snapshot.wishlist.isEmpty { EmptyFeatureView(icon: "gift", title: "Список пуст", message: "Сохраните вещи и впечатления, которые хочется осуществить.") }; ForEach(store.snapshot.wishlist) { item in LiferaCard { HStack { VStack(alignment: .leading, spacing: 5) { Text(item.title).font(.headline); Text(item.category ?? item.status).font(.caption).foregroundStyle(.secondary) }; Spacer(); if let price = item.price { Text(price, format: .currency(code: item.currency)).font(.subheadline.weight(.medium)) } } } } } }.toolbar { Button { adding = true } label: { Image(systemName: "plus") } }.sheet(isPresented: $adding) { QuickTitleSheet(title: "Новое желание") { await store.addWishlist(title: $0) } } }
}
private struct ArchiveListView: View {
    @EnvironmentObject var store: AppDataStore
    @State private var adding = false
    var body: some View { FeatureContainer(title: "Архив") { VStack(spacing: 12) { if store.snapshot.archive.isEmpty { EmptyFeatureView(icon: "books.vertical", title: "Архив пуст", message: "Книги, подкасты и заметки появятся здесь.") }; ForEach(store.snapshot.archive) { item in LiferaCard { VStack(alignment: .leading, spacing: 5) { Text(item.title).font(.headline); Text(item.creator ?? item.type).font(.caption).foregroundStyle(.secondary); if let rating = item.rating { Text("Оценка \(rating.formatted())").font(.caption).foregroundStyle(LiferaTheme.orange) } } } } } }.toolbar { Button { adding = true } label: { Image(systemName: "plus") } }.sheet(isPresented: $adding) { QuickTitleSheet(title: "Новая заметка") { await store.addArchive(title: $0) } } }
}
private struct CapitalView: View {
    @EnvironmentObject var store: AppDataStore
    var body: some View { FeatureContainer(title: "Капитал") { VStack(spacing: 12) { if store.snapshot.accounts.isEmpty { EmptyFeatureView(icon: "wallet.bifold", title: "Счетов пока нет", message: "Добавьте первый счёт в веб-версии.") }; ForEach(store.snapshot.accounts) { account in LiferaCard { HStack { VStack(alignment: .leading) { Text(account.name).font(.headline); Text(account.type).font(.caption).foregroundStyle(.secondary) }; Spacer(); Text(account.balance, format: .currency(code: account.currency)).font(.headline) } } } } } }
}

private struct ImpressionsHubView: View {
    @EnvironmentObject var store: AppDataStore
    var body: some View { FeatureContainer(title: "Впечатления") { VStack(spacing: 12) { impression("Кино и сериалы", "film", store.snapshot.media.filter { $0.type != "game" }.map { ($0.id, $0.title, $0.rating) }); impression("Игры", "gamecontroller", store.snapshot.media.filter { $0.type == "game" }.map { ($0.id, $0.title, $0.rating) }); impression("Активности", "figure.run", store.snapshot.activities.map { ($0.id, $0.title, $0.rating) }); impression("Вещи", "shippingbox", store.snapshot.things.map { ($0.id, $0.title, $0.rating) }); impression("Путешествия", "map", store.snapshot.travel.map { ($0.id, $0.title, $0.rating) }) } } }
    private func impression(_ title: String, _ icon: String, _ items: [(UUID, String, Double?)]) -> some View { LiferaCard { VStack(alignment: .leading, spacing: 9) { Label(title, systemImage: icon).font(.headline); if items.isEmpty { Text("Пока пусто").font(.subheadline).foregroundStyle(.secondary) } else { ForEach(items.prefix(4), id: \.0) { item in HStack { Text(item.1).lineLimit(1); Spacer(); if let rating = item.2 { Text(rating.formatted()).foregroundStyle(LiferaTheme.orange) } }.font(.subheadline) } } } } }
}

private struct QuickTitleSheet: View {
    let title: String
    let save: (String) async -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var value = ""
    var body: some View { NavigationStack { Form { TextField("Название", text: $value) }.navigationTitle(title).toolbar { ToolbarItem(placement: .cancellationAction) { Button("Отмена") { dismiss() } }; ToolbarItem(placement: .confirmationAction) { Button("Сохранить") { Task { await save(value); dismiss() } }.disabled(value.trimmingCharacters(in: .whitespaces).isEmpty) } } } }
}

private struct NativeSettingsView: View {
    @EnvironmentObject private var auth: AuthViewModel
    @EnvironmentObject private var appLock: AppLockController
    @EnvironmentObject private var store: AppDataStore
    @AppStorage("lifera.sound") private var sound = true
    @AppStorage("lifera.theme") private var theme = "system"

    var body: some View {
        Form {
            Section("Оформление") { Picker("Тема", selection: $theme) { Text("Как на устройстве").tag("system"); Text("Светлая").tag("light"); Text("Тёмная").tag("dark") }; Toggle("Звуки", isOn: $sound) }
            Section("Приватность") { Button("Заблокировать сейчас") { appLock.lock() }; Text("LIFERA автоматически блокируется через 30 секунд в фоне.").font(.caption).foregroundStyle(.secondary) }
            Section("Синхронизация") { LabeledContent("Ожидают отправки", value: "\(store.pendingCount)"); Button("Обновить сейчас") { Task { await store.refresh() } } }
            Section { Button("Выйти", role: .destructive) { store.clearLocalData(); Task { try? await auth.signOut() } } }
        }.navigationTitle("Настройки")
    }
}
