import SwiftUI
import UIKit
import WebKit
import Network

/// Сайт LIFERA на весь экран. Вход, куки и все экраны те же, что в браузере.
/// Состояние загрузки: пока страница не показалась, поверх неё лежит заставка с логотипом.
final class WebState: ObservableObject {
    @Published var ready = false
    @Published var resumeToken = 0

    func resume() { resumeToken &+= 1 }
}

struct WebContainer: UIViewRepresentable {
    @ObservedObject var state: WebState

    func makeCoordinator() -> Coordinator { Coordinator(state: state) }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.allowsInlineMediaPlayback = true
        // Звук привычек играет WebAudio после нажатия: разрешаем без доп. запросов
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.applicationNameForUserAgent = "LiferaApp/1.0"

        // Сайт узнаёт, что он внутри приложения, и может просить вибрацию
        let marker = WKUserScript(source: "window.__LIFERA_NATIVE__ = true;", injectionTime: .atDocumentStart, forMainFrameOnly: true)
        configuration.userContentController.addUserScript(marker)
        configuration.userContentController.add(context.coordinator, name: "haptic")
        configuration.userContentController.add(context.coordinator, name: "health")

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.scrollView.contentInsetAdjustmentBehavior = .never // отступы под вырез задаёт сам сайт (safe-area)
        webView.scrollView.bounces = true
        webView.isOpaque = false
        webView.backgroundColor = UIColor(named: "LaunchBackground")
        webView.scrollView.backgroundColor = UIColor(named: "LaunchBackground")
        webView.isInspectable = true

        let refresh = UIRefreshControl()
        refresh.tintColor = UIColor(red: 0.95, green: 0.42, blue: 0.11, alpha: 1)
        refresh.addTarget(context.coordinator, action: #selector(Coordinator.pulled(_:)), for: .valueChanged)
        webView.scrollView.refreshControl = refresh

        context.coordinator.webView = webView
        context.coordinator.startNetworkMonitoring()
        webView.load(URLRequest(url: Config.startURL))
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {
        context.coordinator.resumeIfNeeded(token: state.resumeToken)
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
        weak var webView: WKWebView?
        private let state: WebState
        init(state: WebState) { self.state = state }
        deinit { networkMonitor.cancel() }
        private let light = UIImpactFeedbackGenerator(style: .light)
        private let medium = UIImpactFeedbackGenerator(style: .medium)
        private let notify = UINotificationFeedbackGenerator()
        private let networkMonitor = NWPathMonitor()
        private let networkQueue = DispatchQueue(label: "app.lifera.network")
        private var lastResumeToken = -1
        private var requestedInitialHealthSync = false
        private var isShowingFailurePage = false
        private var attemptedSessionRecovery = false

        func startNetworkMonitoring() {
            networkMonitor.pathUpdateHandler = { [weak self] path in
                DispatchQueue.main.async {
                    self?.notifyNetwork(online: path.status == .satisfied)
                }
            }
            networkMonitor.start(queue: networkQueue)
        }

        func resumeIfNeeded(token: Int) {
            guard token != lastResumeToken else { return }
            lastResumeToken = token
            evaluateNativeEvent("lifera:native-resume")
        }

        private func notifyNetwork(online: Bool) {
            evaluateNativeEvent(online ? "online" : "offline")
            if online {
                if isShowingFailurePage {
                    isShowingFailurePage = false
                    webView?.load(URLRequest(url: Config.startURL, cachePolicy: .reloadIgnoringLocalCacheData))
                } else {
                    evaluateNativeEvent("lifera:native-resume")
                }
            }
        }

        private func evaluateNativeEvent(_ name: String) {
            let source = "window.dispatchEvent(new Event('\(name)')); navigator.serviceWorker?.controller?.postMessage({type:'SYNC_NOW'});"
            webView?.evaluateJavaScript(source)
        }

        @objc func pulled(_ sender: UIRefreshControl) {
            evaluateNativeEvent("lifera:native-refresh")
            webView?.reload()
        }

        // MARK: вибрация по просьбе сайта
        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            if message.name == "health" {
                if let body = message.body as? [String: Any], body["cmd"] as? String == "sync" {
                    startHealthSync(days: (body["days"] as? Int) ?? 365)
                }
                return
            }
            guard message.name == "haptic", let kind = message.body as? String else { return }
            switch kind {
            case "light": light.impactOccurred()
            case "medium": medium.impactOccurred()
            case "success": notify.notificationOccurred(.success)
            case "warning": notify.notificationOccurred(.warning)
            default: break
            }
        }

        // MARK: Apple Здоровье

        private var healthTask: Task<Void, Never>?
        private let health = HealthSync()

        /// Читает Здоровье и по частям отдаёт сайту; сайт сам пишет в базу от имени вошедшего пользователя.
        private func startHealthSync(days: Int) {
            guard healthTask == nil else { return }
            healthTask = Task { [weak self] in
                guard let self else { return }
                do {
                    try await self.health.run(days: days, stage: { name in
                        await self.call("stage", argument: Self.js(string: Self.stageTitle(name)))
                    }, deliver: { batch in
                        for part in Self.split(batch) {
                            if let json = Self.json(part) { await self.call("receive", argument: json) }
                        }
                    })
                    await self.call("done", argument: "")
                } catch {
                    await self.call("fail", argument: Self.js(string: error.localizedDescription))
                }
                self.healthTask = nil
            }
        }

        @MainActor
        private func call(_ method: String, argument: String) async {
            _ = try? await webView?.evaluateJavaScript("window.__liferaHealth && window.__liferaHealth.\(method)(\(argument))")
        }

        /// Большие пакеты режем, чтобы не передавать в страницу огромную строку.
        private static func split(_ batch: Batch) -> [Batch] {
            var parts: [Batch] = []
            var index = 0
            while index < batch.metrics.count {
                let end = min(index + 400, batch.metrics.count)
                parts.append(Batch(metrics: Array(batch.metrics[index..<end])))
                index = end
            }
            index = 0
            while index < batch.workouts.count {
                let end = min(index + 200, batch.workouts.count)
                parts.append(Batch(workouts: Array(batch.workouts[index..<end])))
                index = end
            }
            return parts
        }

        private static func json<T: Encodable>(_ value: T) -> String? {
            guard let data = try? JSONEncoder().encode(value) else { return nil }
            return String(data: data, encoding: .utf8)
        }

        private static func js(string: String) -> String {
            json(string) ?? "\"\""
        }

        private static func stageTitle(_ key: String) -> String {
            switch key {
            case "sleep": return "Читаю сон"
            case "mindful": return "Читаю осознанность"
            case "workouts": return "Читаю тренировки"
            case "Запрашиваю доступ": return key
            default: return "Читаю показатели"
            }
        }

        // MARK: переходы
        private func isInternal(_ url: URL) -> Bool {
            guard let host = url.host else { return true }
            return host == Config.baseURL.host || host.hasSuffix(".supabase.co")
        }

        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = action.request.url else { return decisionHandler(.allow) }
            let scheme = url.scheme ?? ""
            if ["http", "https"].contains(scheme), !isInternal(url), action.navigationType == .linkActivated {
                UIApplication.shared.open(url)
                return decisionHandler(.cancel)
            }
            if ["tel", "mailto"].contains(scheme) {
                UIApplication.shared.open(url)
                return decisionHandler(.cancel)
            }
            decisionHandler(.allow)
        }

        func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
            if let scheme = webView.url?.scheme, ["http", "https"].contains(scheme) {
                isShowingFailurePage = false
            }
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { [weak self, weak webView] in
                webView?.evaluateJavaScript("document.body?.innerText || ''") { value, _ in
                    guard let self, let webView, let text = value as? String else { return }
                    if text.contains("This page couldn’t load") || text.contains("This page couldn't load") {
                        self.recoverBrokenSession(in: webView)
                    }
                }
            }
            webView.scrollView.refreshControl?.endRefreshing()
            // даём странице один кадр отрисоваться, затем убираем заставку
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { self.state.ready = true }
            guard !isShowingFailurePage else { return }
            // После установки новой нативной версии localStorage сохраняется и
            // может удерживать 30-минутный cooldown от старого алгоритма. Один
            // раз за запуск принудительно перечитываем последние дни HealthKit.
            guard !requestedInitialHealthSync else { return }
            requestedInitialHealthSync = true
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in
                self?.evaluateNativeEvent("lifera:native-refresh")
            }
        }

        private func recoverBrokenSession(in webView: WKWebView) {
            guard !attemptedSessionRecovery else {
                showOffline(in: webView, error: URLError(.cannotLoadFromNetwork))
                return
            }
            attemptedSessionRecovery = true
            let loginURL = Config.baseURL.appendingPathComponent("login")
            let cookieStore = webView.configuration.websiteDataStore.httpCookieStore
            cookieStore.getAllCookies { cookies in
                let authCookies = cookies.filter {
                    $0.domain.hasSuffix("lifera.app") || $0.domain.hasSuffix("supabase.co")
                }
                let group = DispatchGroup()
                for cookie in authCookies {
                    group.enter()
                    cookieStore.delete(cookie) { group.leave() }
                }
                group.notify(queue: .main) {
                    webView.load(URLRequest(url: loginURL, cachePolicy: .reloadIgnoringLocalCacheData))
                }
            }
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            webView.scrollView.refreshControl?.endRefreshing()
            state.ready = true
            showOffline(in: webView, error: error)
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            webView.scrollView.refreshControl?.endRefreshing()
            state.ready = true
            showOffline(in: webView, error: error)
        }

        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            webView.reload()
        }

        private func showOffline(in webView: WKWebView, error: Error) {
            if (error as NSError).code == NSURLErrorCancelled { return }
            guard !isShowingFailurePage else { return }
            isShowingFailurePage = true
            let html = """
            <html><head>
            <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
            <meta name="color-scheme" content="light dark">
            </head>
            <body style="margin:0;background:#0a0908;color:#fff;font-family:-apple-system,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;text-align:center;padding:env(safe-area-inset-top) 24px env(safe-area-inset-bottom);box-sizing:border-box">
            <div style="width:46px;height:46px;border:1px solid rgba(255,255,255,.14);border-radius:16px;display:grid;place-items:center;margin-bottom:18px;color:#f4772a;font-size:23px">↻</div>
            <p style="font-size:21px;font-weight:600;margin:0 0 8px">LIFERA временно недоступна</p>
            <p style="font-size:15px;line-height:1.45;opacity:.62;margin:0 0 26px;max-width:290px">Проверьте подключение. Приложение продолжит загрузку автоматически, когда связь восстановится.</p>
            <a href="\(Config.startURL.absoluteString)" style="background:#f26a1b;color:#fff;text-decoration:none;padding:12px 28px;border-radius:999px;font-size:15px;font-weight:600">Повторить сейчас</a>
            </body></html>
            """
            webView.loadHTMLString(html, baseURL: URL(string: "lifera-offline://local"))
        }

        // MARK: окна, которые WKWebView сам не показывает (confirm / alert / prompt)
        func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
            present(message: message, actions: [("OK", .default, { completionHandler() })])
        }

        func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
            present(message: message, actions: [
                ("Отмена", .cancel, { completionHandler(false) }),
                ("OK", .default, { completionHandler(true) }),
            ])
        }

        func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
            let alert = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
            alert.addTextField { $0.text = defaultText }
            alert.addAction(UIAlertAction(title: "Отмена", style: .cancel) { _ in completionHandler(nil) })
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(alert.textFields?.first?.text) })
            topController()?.present(alert, animated: true)
        }

        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            // target="_blank": свои страницы открываем в этом же окне, чужие в Safari
            if let url = action.request.url {
                if isInternal(url) { webView.load(action.request) } else { UIApplication.shared.open(url) }
            }
            return nil
        }

        private func present(message: String, actions: [(String, UIAlertAction.Style, () -> Void)]) {
            let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            for (title, style, handler) in actions {
                alert.addAction(UIAlertAction(title: title, style: style) { _ in handler() })
            }
            topController()?.present(alert, animated: true)
        }

        private func topController() -> UIViewController? {
            let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
            var top = scene?.windows.first(where: \.isKeyWindow)?.rootViewController
            while let presented = top?.presentedViewController { top = presented }
            return top
        }
    }
}
