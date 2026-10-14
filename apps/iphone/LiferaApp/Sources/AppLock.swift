import LocalAuthentication
import SwiftUI

/// Закрывает приложение Face ID, если оно пробыло в фоне дольше минуты. Если Face ID недоступен, спрашивает код-пароль.
@MainActor
final class AppLock: ObservableObject {
    @Published private(set) var isLocked = false
    private var leftAt: Date?
    private var checking = false
    private let grace: TimeInterval = 60

    func scenePhaseChanged(_ phase: ScenePhase) {
        switch phase {
        case .background:
            if leftAt == nil { leftAt = Date() }
        case .inactive:
            break
        case .active:
            defer { leftAt = nil }
            if let leftAt, Date().timeIntervalSince(leftAt) > grace {
                isLocked = true
                unlock()
            } else if isLocked {
                unlock()
            }
        @unknown default:
            break
        }
    }

    func unlock() {
        guard !checking else { return }
        let context = LAContext()
        var error: NSError?
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) else {
            // На устройстве нет ни Face ID, ни кода: блокировать нечем, пускаем.
            isLocked = false
            return
        }
        checking = true
        context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: "Открыть LIFERA") { ok, _ in
            Task { @MainActor in
                self.checking = false
                if ok { self.isLocked = false }
            }
        }
    }
}

struct LockCover: View {
    @ObservedObject var lock: AppLock

    var body: some View {
        ZStack {
            Color("LaunchBackground").ignoresSafeArea()
            VStack(spacing: 22) {
                Image(systemName: "faceid")
                    .font(.system(size: 46, weight: .light))
                    .foregroundStyle(.white.opacity(0.9))
                Text("LIFERA закрыта")
                    .font(.system(size: 17, weight: .medium))
                    .foregroundStyle(.white)
                Button("Открыть") { lock.unlock() }
                    .font(.system(size: 15, weight: .medium))
                    .padding(.horizontal, 26)
                    .padding(.vertical, 11)
                    .background(Capsule().fill(Color(red: 0.95, green: 0.42, blue: 0.11)))
                    .foregroundStyle(.white)
            }
        }
    }
}
