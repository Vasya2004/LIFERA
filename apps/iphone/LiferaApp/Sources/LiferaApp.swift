import SwiftUI

@main
struct LiferaApp: App {
    @Environment(\.scenePhase) private var scenePhase
    @StateObject private var lock = AppLock()
    @StateObject private var web = WebState()
    @State private var showLaunch = true

    var body: some Scene {
        WindowGroup {
            ZStack {
                Color("LaunchBackground").ignoresSafeArea()
                WebContainer(state: web)
                    .ignoresSafeArea()
                if showLaunch {
                    LaunchView(web: web) { showLaunch = false }
                }
                if lock.isLocked {
                    LockCover(lock: lock)
                        .transition(.opacity)
                }
            }
            .animation(.easeOut(duration: 0.25), value: lock.isLocked)
            .onChange(of: scenePhase) { _, phase in
                lock.scenePhaseChanged(phase)
                if phase == .active { web.resume() }
            }
        }
    }
}
