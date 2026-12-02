import SwiftUI
import SwiftData

@main
struct LiferaApp: App {
    @StateObject private var auth = AuthViewModel()
    @StateObject private var appLock = AppLockController()
    @AppStorage("lifera.theme") private var theme = "system"

    private let modelContainer: ModelContainer = {
        do {
            return try ModelContainer(for: CachedPayload.self, PendingMutation.self)
        } catch {
            fatalError("Не удалось открыть локальное хранилище LIFERA: \(error)")
        }
    }()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(auth)
                .environmentObject(appLock)
                .modelContainer(modelContainer)
                .preferredColorScheme(preferredColorScheme)
                .onOpenURL { url in
                    Task { try? await supabase.auth.session(from: url) }
                }
        }
    }

    private var preferredColorScheme: ColorScheme? {
        switch theme {
        case "light": .light
        case "dark": .dark
        default: nil
        }
    }
}
