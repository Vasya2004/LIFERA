import SwiftUI
import SwiftData

struct MainTabView: View {
    @Environment(\.modelContext) private var context
    @StateObject private var store = AppDataStore()
    @StateObject private var network = NetworkMonitor()

    var body: some View {
        TabView {
            HomeView().tabItem { Label("Главная", systemImage: "house") }
            HabitsView().tabItem { Label("Привычки", systemImage: "checklist") }
            HealthView().tabItem { Label("Здоровье", systemImage: "heart.text.square") }
            JournalView().tabItem { Label("Дневник", systemImage: "book.closed") }
            MoreView().tabItem { Label("Ещё", systemImage: "ellipsis") }
        }
        .tint(LiferaTheme.orange)
        .environmentObject(store)
        .safeAreaInset(edge: .top, spacing: 0) {
            if !network.isConnected || store.pendingCount > 0 {
                HStack(spacing: 7) {
                    Image(systemName: network.isConnected ? "arrow.triangle.2.circlepath" : "wifi.slash")
                    Text(network.isConnected ? "Синхронизация: \(store.pendingCount)" : "Офлайн-режим")
                }
                .font(.caption.weight(.medium))
                .padding(.horizontal, 12).padding(.vertical, 6)
                .background(.ultraThinMaterial, in: Capsule())
                .padding(.top, 4)
            }
        }
        .task {
            store.configure(context: context)
            await store.refresh()
        }
        .onChange(of: network.isConnected) { _, connected in
            if connected { Task { await store.refresh() } }
        }
    }
}

struct FeatureContainer<Content: View>: View {
    let title: String
    @ViewBuilder let content: Content

    var body: some View {
        ZStack {
            LiferaBackground()
            ScrollView { content.padding(16).padding(.bottom, 20) }
        }
        .navigationTitle(title)
#if os(iOS)
        .navigationBarTitleDisplayMode(.large)
#endif
    }
}
