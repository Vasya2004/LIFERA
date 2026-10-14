import SwiftUI

@main
struct LiferaApp: App {
    @Environment(\.scenePhase) private var scenePhase
    @StateObject private var lock = AppLock()
    @StateObject private var web = WebState()

    var body: some Scene {
        WindowGroup {
            ZStack {
                Color("LaunchBackground").ignoresSafeArea()
                WebContainer(state: web)
                    .ignoresSafeArea()
                if !web.ready {
                    Splash()
                        .transition(.opacity)
                }
                if lock.isLocked {
                    LockCover(lock: lock)
                        .transition(.opacity)
                }
            }
            .animation(.easeOut(duration: 0.25), value: lock.isLocked)
            .animation(.easeOut(duration: 0.45), value: web.ready)
            .onChange(of: scenePhase) { _, phase in
                lock.scenePhaseChanged(phase)
            }
        }
    }
}

/// Заставка при запуске: тёмный фон и знак LIFERA.
struct Splash: View {
    var body: some View {
        ZStack {
            Color("LaunchBackground").ignoresSafeArea()
            Image("Mark")
                .resizable()
                .scaledToFit()
                .frame(width: 54)
        }
    }
}
