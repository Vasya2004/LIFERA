import SwiftUI
#if canImport(LocalAuthentication)
import LocalAuthentication
#endif

@MainActor
final class AppLockController: ObservableObject {
    @Published private(set) var isLocked = true
    @Published private(set) var shouldCoverContent = false
    @Published var errorMessage: String?

    private var backgroundedAt: Date?
    private let relockInterval: TimeInterval = 30

    func handle(_ phase: ScenePhase) {
        switch phase {
        case .background, .inactive:
            shouldCoverContent = true
            if backgroundedAt == nil { backgroundedAt = Date() }
        case .active:
            shouldCoverContent = false
            if let backgroundedAt, Date().timeIntervalSince(backgroundedAt) >= relockInterval {
                isLocked = true
            }
            self.backgroundedAt = nil
            if isLocked { Task { await unlock() } }
        @unknown default:
            break
        }
    }

    func lock() {
        isLocked = true
    }

    func unlock() async {
#if os(iOS)
        let context = LAContext()
        var error: NSError?
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) else {
            // Симулятор или устройство без кода: не блокируем пользователя навсегда.
            isLocked = false
            return
        }
        do {
            let success = try await context.evaluatePolicy(
                .deviceOwnerAuthentication,
                localizedReason: "Открыть личные данные"
            )
            if success {
                errorMessage = nil
                isLocked = false
            }
        } catch {
            errorMessage = "Не удалось подтвердить личность. Попробуйте ещё раз."
        }
#else
        isLocked = false
#endif
    }
}

struct AppUnlockView: View {
    @EnvironmentObject private var appLock: AppLockController

    var body: some View {
        ZStack {
            LiferaBackground()
            VStack(spacing: 18) {
                LiferaMark(size: 62)
                Text("LIFERA").font(.title2.weight(.semibold)).tracking(5)
                Text("Ваши данные защищены")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                Button("Открыть с Face ID") { Task { await appLock.unlock() } }
                    .buttonStyle(LiferaPrimaryButtonStyle())
                if let errorMessage = appLock.errorMessage {
                    Text(errorMessage).font(.footnote).foregroundStyle(.red)
                }
            }
            .padding(28)
        }
    }
}

struct PrivacyCoverView: View {
    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            LiferaMark(size: 58).foregroundStyle(.white)
        }
        .accessibilityHidden(true)
    }
}

struct LaunchView: View {
    var body: some View {
        ZStack {
            LiferaBackground()
            VStack(spacing: 16) {
                LiferaMark(size: 58)
                ProgressView().tint(LiferaTheme.orange)
            }
        }
    }
}
