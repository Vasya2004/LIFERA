import SwiftUI
import UIKit

// MARK: - Знак LIFERA как векторная фигура (контуры из apps/web/public/brand/lifera-mark.svg, область 105 × 157)

struct MarkShape: Shape {
    func path(in rect: CGRect) -> Path {
        let scale = min(rect.width / 105, rect.height / 157)
        let width = 105 * scale
        let height = 157 * scale
        let ox = rect.minX + (rect.width - width) / 2
        let oy = rect.minY + (rect.height - height) / 2
        var result = Path()
        for d in MarkShape.paths {
            result.addPath(SVGPathParser.parse(d))
        }
        return result.applying(CGAffineTransform(scaleX: scale, y: scale).concatenating(CGAffineTransform(translationX: ox, y: oy)))
    }

    static let paths: [String] = [
        "M0 13.9925V28.0377L11.6113 34.9006C17.9924 38.6779 23.3796 41.8168 23.5888 41.9232C24.1642 42.1892 41.0581 32.5066 41.0581 31.9214C41.0581 31.5489 35.8278 28.1441 29.4468 24.3668L17.7831 17.3974V8.72557V0.000552307H8.89157H0V13.9925Z",
        "M86.7185 8.83135L86.5616 17.7159L57.5334 33.623C41.5809 42.348 25.4716 51.1262 21.7581 53.0946C11.8728 58.3083 6.48558 64.0008 2.92897 72.8854C0.366121 79.3227 0 82.6212 0 100.55C0 109.594 0.156909 117.042 0.313818 117.042C0.523031 117.042 4.65497 114.808 9.62376 112.095C14.5402 109.328 26.3607 102.838 35.8276 97.6239C45.3467 92.4102 60.6192 83.9512 69.7723 78.8971C78.9253 73.843 86.5616 69.7997 86.7185 69.9593C86.8754 70.0657 86.5616 71.8214 86.0908 73.7898C85.0448 78.0991 82.325 82.4616 79.2914 84.5364C78.0885 85.3344 69.72 90.1225 60.6715 95.1234C51.6231 100.124 34.3108 109.701 22.2288 116.351L0.261515 128.48L0.104606 142.472L0 156.411H8.89152H17.783V147.899C17.783 139.653 17.8353 139.387 18.986 138.642C20.3459 137.791 57.8472 117.095 75.5779 107.466C82.2204 103.848 88.5491 100.284 89.752 99.4327C93.6225 96.7727 98.1728 91.2397 100.37 86.5581C104.188 78.6311 104.292 77.9395 104.502 57.8295C104.606 47.9873 104.449 39.9008 104.24 39.9008C103.822 39.9008 86.4046 49.4237 37.3967 76.3435C27.9298 81.5572 19.7183 86.0792 19.2475 86.3985C18.7768 86.6645 18.2015 86.7709 18.0446 86.6113C17.3123 85.9196 19.4567 79.4291 21.3396 76.6627C24.2686 72.3002 23.1703 72.9386 59.1025 53.201C66.7387 48.9981 80.076 41.6564 88.8106 36.8683L104.606 28.0901V14.0451V-2.02209e-05H95.7146H86.8231L86.7185 8.83135Z",
        "M72.23 119.117C67.5227 121.724 63.4953 124.065 63.2338 124.331C62.9723 124.597 67.8365 127.842 74.7929 131.938L86.8226 139.121V147.739V156.411H95.7142H104.606L104.501 142.472L104.344 128.48L92.8375 121.511C86.5088 117.627 81.2262 114.435 81.0693 114.435C80.9123 114.435 76.9373 116.563 72.23 119.117Z",
    ]
}

extension MarkShape {
    /// Точка внутри заливки знака (в долях ширины и высоты), ближайшая к центру. Вокруг неё «окно» разворачивается на весь экран.
    static let anchor: UnitPoint = {
        let path = MarkShape().path(in: CGRect(x: 0, y: 0, width: 105, height: 157))
        let center = CGPoint(x: 52.5, y: 78.5)
        var best: (CGPoint, CGFloat)?
        var y: CGFloat = 4
        while y < 153 {
            var x: CGFloat = 4
            while x < 101 {
                let point = CGPoint(x: x, y: y)
                // берём точку, вокруг которой заливка шире всего: все четыре соседние точки на расстоянии 4 тоже внутри
                if path.contains(point),
                   path.contains(CGPoint(x: x + 4, y: y)), path.contains(CGPoint(x: x - 4, y: y)),
                   path.contains(CGPoint(x: x, y: y + 4)), path.contains(CGPoint(x: x, y: y - 4)) {
                    let distance = hypot(x - center.x, y - center.y)
                    if best == nil || distance < best!.1 { best = (point, distance) }
                }
                x += 1
            }
            y += 1
        }
        let point = best?.0 ?? center
        return UnitPoint(x: point.x / 105, y: point.y / 157)
    }()
}

/// Разбор путей SVG из команд M, L, H, V, C, Z (абсолютные), этого хватает для знака.
enum SVGPathParser {
    static func parse(_ d: String) -> Path {
        var path = Path()
        var tokens: [String] = []
        var number = ""
        func flush() {
            if !number.isEmpty { tokens.append(number); number = "" }
        }
        for ch in d {
            if ch.isLetter {
                flush()
                tokens.append(String(ch))
            } else if ch == " " || ch == "," {
                flush()
            } else if ch == "-" {
                // минус начинает новое число, если перед ним не знак экспоненты
                if !number.isEmpty, !number.hasSuffix("e") { flush() }
                number.append(ch)
            } else {
                number.append(ch)
            }
        }
        flush()

        var i = 0
        var command = "M"
        var current = CGPoint.zero
        func next() -> CGFloat {
            defer { i += 1 }
            return CGFloat(Double(tokens[i]) ?? 0)
        }
        while i < tokens.count {
            if let first = tokens[i].first, first.isLetter {
                command = tokens[i]
                i += 1
                if command == "Z" { path.closeSubpath(); continue }
            }
            switch command {
            case "M":
                current = CGPoint(x: next(), y: next())
                path.move(to: current)
                command = "L"
            case "L":
                current = CGPoint(x: next(), y: next())
                path.addLine(to: current)
            case "H":
                current = CGPoint(x: next(), y: current.y)
                path.addLine(to: current)
            case "V":
                current = CGPoint(x: current.x, y: next())
                path.addLine(to: current)
            case "C":
                let c1 = CGPoint(x: next(), y: next())
                let c2 = CGPoint(x: next(), y: next())
                current = CGPoint(x: next(), y: next())
                path.addCurve(to: current, control1: c1, control2: c2)
            default:
                i += 1
            }
        }
        return path
    }
}

// MARK: - Заставка

/// Запуск: знак прорисовывается светящейся линией, заливается белым, по нему проходит блик, затем камера «пролетает» сквозь знак в приложение.
/// Заставка держится, пока сайт не загрузился, но не короче самой анимации.
struct LaunchView: View {
    @ObservedObject var web: WebState
    let onFinished: () -> Void

    @State private var draw: CGFloat = 0
    @State private var fill: Double = 0
    @State private var glow: Double = 0
    @State private var glowScale: CGFloat = 0.5
    @State private var shine: CGFloat = -1.2
    @State private var introDone = false
    @State private var exiting = false
    @State private var exitScale: CGFloat = 1
    @State private var holeScale: CGFloat = 1
    @State private var logoOpacity: Double = 1
    @State private var backgroundOpacity: Double = 1

    private let accent = Color(red: 0.95, green: 0.42, blue: 0.11)
    private let accentLight = Color(red: 1.0, green: 0.70, blue: 0.42)
    private let logoWidth: CGFloat = 76
    /// Во сколько раз разворачивается окно: хватает, чтобы заливка знака закрыла весь экран.
    private static let portalScale: CGFloat = 90
    /// Только для проверки: LIFERA_SLOW=6 замедляет выход в 6 раз (задаётся в окружении запуска симулятора).
    private var slow: Double { Double(ProcessInfo.processInfo.environment["LIFERA_SLOW"] ?? "") ?? 1 }
    private var reduceMotion: Bool { UIAccessibility.isReduceMotionEnabled }

    var body: some View {
        ZStack {
            // Тёмный фон с вырезом в форме знака: пока вырез мал, он закрыт белым знаком; при выходе через него виден сайт
            Color("LaunchBackground")
                .mask(
                    ZStack {
                        Rectangle().fill(Color.black)
                        MarkShape()
                            .fill(Color.black)
                            .frame(width: logoWidth, height: logoWidth * 157 / 105)
                            .scaleEffect(holeScale, anchor: MarkShape.anchor)
                            .blendMode(.destinationOut)
                    }
                    .compositingGroup()
                )
                .opacity(backgroundOpacity)
                .ignoresSafeArea()

            // Свечение за знаком
            Circle()
                .fill(RadialGradient(colors: [accent.opacity(0.55), accent.opacity(0.0)], center: .center, startRadius: 0, endRadius: 170))
                .frame(width: 340, height: 340)
                .scaleEffect(glowScale)
                .opacity(glow * logoOpacity)
                .blur(radius: 6)

            ZStack {
                // Контур: прорисовывается линией от оранжевого к белому
                MarkShape()
                    .trim(from: 0, to: draw)
                    .stroke(LinearGradient(colors: [accent, accentLight, .white], startPoint: .top, endPoint: .bottom), style: StrokeStyle(lineWidth: 1.6, lineCap: .round, lineJoin: .round))
                    .shadow(color: accent.opacity(0.9), radius: 6)

                // Заливка
                MarkShape()
                    .fill(.white)
                    .opacity(fill)

                // Блик, пробегающий по заливке
                MarkShape()
                    .fill(Color.clear)
                    .overlay(
                        GeometryReader { proxy in
                            LinearGradient(colors: [.clear, accentLight.opacity(0.95), .white, accentLight.opacity(0.95), .clear], startPoint: .leading, endPoint: .trailing)
                                .frame(width: proxy.size.width * 0.9)
                                .rotationEffect(.degrees(18))
                                .offset(x: proxy.size.width * shine)
                                .blendMode(.plusLighter)
                        }
                        .mask(MarkShape())
                    )
                    .opacity(fill)
            }
            .frame(width: logoWidth, height: logoWidth * 157 / 105)
            .scaleEffect(exitScale, anchor: MarkShape.anchor)
            .opacity(logoOpacity)
        }
        .onAppear(perform: start)
        .onChange(of: web.ready) { _, _ in tryExit() }
    }

    // MARK: Сценарий

    private func start() {
        if reduceMotion {
            draw = 1
            fill = 1
            glow = 0.5
            glowScale = 1
            introDone = true
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { tryExit() }
            return
        }

        withAnimation(.easeOut(duration: 0.9)) {
            glow = 0.9
            glowScale = 1
        }
        withAnimation(.timingCurve(0.45, 0.05, 0.25, 1, duration: 1.15)) {
            draw = 1
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.7) {
            withAnimation(.easeInOut(duration: 0.55)) { fill = 1 }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) {
            UIImpactFeedbackGenerator(style: .soft).impactOccurred()
            withAnimation(.easeInOut(duration: 0.8)) { shine = 1.2 }
            // Лёгкое «дыхание» свечения
            withAnimation(.easeInOut(duration: 0.9)) { glow = 0.55; glowScale = 1.12 }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.0) {
            introDone = true
            // Если сайт ещё грузится, свечение мягко дышит
            if !web.ready && !exiting {
                withAnimation(.easeInOut(duration: 1.3).repeatForever(autoreverses: true)) { glow = 0.3; glowScale = 1.25 }
            }
            tryExit()
        }
    }

    /// Уходим, когда проиграно вступление и сайт готов показаться.
    private func tryExit() {
        guard introDone, web.ready, !exiting else { return }
        exiting = true
        if reduceMotion {
            withAnimation(.easeOut(duration: 0.3)) { backgroundOpacity = 0; logoOpacity = 0 }
        } else {
            // Белый знак гаснет, и на его месте остаётся окно, через которое видно приложение. Окно разворачивается на весь экран.
            withAnimation(.easeOut(duration: 0.14 * slow)) { logoOpacity = 0 }
            withAnimation(.timingCurve(0.6, 0, 0.85, 0.45, duration: 0.5 * slow)) {
                exitScale = Self.portalScale
                holeScale = Self.portalScale
            }
            withAnimation(.easeOut(duration: 0.15 * slow).delay(0.38 * slow)) { backgroundOpacity = 0 }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + (reduceMotion ? 0.35 : 0.58 * slow)) { onFinished() }
    }
}
