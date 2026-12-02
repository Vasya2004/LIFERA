import SwiftUI

enum LiferaTheme {
    static let orange = Color(red: 1.0, green: 0.42, blue: 0.16)
    static let cream = Color(red: 0.98, green: 0.94, blue: 0.88)
    static let ink = Color(red: 0.10, green: 0.08, blue: 0.07)
    static let radius: CGFloat = 24
}

struct LiferaBackground: View {
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        LinearGradient(
            colors: scheme == .dark
                ? [Color.black, Color(red: 0.12, green: 0.08, blue: 0.05)]
                : [LiferaTheme.cream, Color(red: 1, green: 0.88, blue: 0.78)],
            startPoint: .topLeading,
            endPoint: .bottomTrailing
        )
        .ignoresSafeArea()
    }
}

struct LiferaCard<Content: View>: View {
    @ViewBuilder let content: Content

    var body: some View {
        content
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(.thinMaterial, in: RoundedRectangle(cornerRadius: LiferaTheme.radius, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: LiferaTheme.radius, style: .continuous)
                    .stroke(.white.opacity(0.45), lineWidth: 1)
            }
    }
}

struct LiferaMark: View {
    let size: CGFloat

    var body: some View {
        Image(systemName: "figure.mind.and.body")
            .font(.system(size: size * 0.62, weight: .medium))
            .frame(width: size, height: size)
            .background(.thinMaterial, in: RoundedRectangle(cornerRadius: size * 0.3, style: .continuous))
            .accessibilityLabel("LIFERA")
    }
}

struct LiferaPrimaryButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .foregroundStyle(.white)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 13)
            .background(LiferaTheme.orange.opacity(configuration.isPressed ? 0.72 : 1), in: Capsule())
            .scaleEffect(configuration.isPressed ? 0.98 : 1)
    }
}

struct EmptyFeatureView: View {
    let icon: String
    let title: String
    let message: String

    var body: some View {
        ContentUnavailableView(title, systemImage: icon, description: Text(message))
    }
}
