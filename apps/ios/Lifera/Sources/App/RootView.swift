import SwiftUI

struct RootView: View {
    @EnvironmentObject private var auth: AuthViewModel
    @EnvironmentObject private var appLock: AppLockController
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        ZStack {
            if auth.isLoading {
                LaunchView()
            } else if auth.session != nil {
                if appLock.isLocked {
                    AppUnlockView()
                } else {
                    MainTabView()
                }
            } else {
                LoginView()
            }

            if appLock.shouldCoverContent, auth.session != nil {
                PrivacyCoverView()
            }
        }
        .task(id: auth.session?.accessToken) {
            if auth.session != nil { await appLock.unlock() }
        }
        .onChange(of: scenePhase) { _, phase in
            appLock.handle(phase)
        }
    }
}
