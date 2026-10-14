import SwiftUI
import UIKit
import WebKit

/// Сайт LIFERA на весь экран. Вход, куки и все экраны те же, что в браузере.
/// Состояние загрузки: пока страница не показалась, поверх неё лежит заставка с логотипом.
final class WebState: ObservableObject {
    @Published var ready = false
}

struct WebContainer: UIViewRepresentable {
    @ObservedObject var state: WebState

    func makeCoordinator() -> Coordinator { Coordinator(state: state) }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        // Звук привычек играет WebAudio после нажатия: разрешаем без доп. запросов
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.applicationNameForUserAgent = "LiferaApp/1.0"

        // Сайт узнаёт, что он внутри приложения, и может просить вибрацию
        let marker = WKUserScript(source: "window.__LIFERA_NATIVE__ = true;", injectionTime: .atDocumentStart, forMainFrameOnly: true)
        configuration.userContentController.addUserScript(marker)
        configuration.userContentController.add(context.coordinator, name: "haptic")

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
        webView.load(URLRequest(url: Config.startURL))
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
        weak var webView: WKWebView?
        private let state: WebState
        init(state: WebState) { self.state = state }
        private let light = UIImpactFeedbackGenerator(style: .light)
        private let medium = UIImpactFeedbackGenerator(style: .medium)
        private let notify = UINotificationFeedbackGenerator()

        @objc func pulled(_ sender: UIRefreshControl) {
            webView?.reload()
        }

        // MARK: вибрация по просьбе сайта
        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.name == "haptic", let kind = message.body as? String else { return }
            switch kind {
            case "light": light.impactOccurred()
            case "medium": medium.impactOccurred()
            case "success": notify.notificationOccurred(.success)
            case "warning": notify.notificationOccurred(.warning)
            default: break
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

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            webView.scrollView.refreshControl?.endRefreshing()
            // даём странице один кадр отрисоваться, затем убираем заставку
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { self.state.ready = true }
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            webView.scrollView.refreshControl?.endRefreshing()
            state.ready = true
            showOffline(in: webView, error: error)
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            webView.scrollView.refreshControl?.endRefreshing()
        }

        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            webView.reload()
        }

        private func showOffline(in webView: WKWebView, error: Error) {
            if (error as NSError).code == NSURLErrorCancelled { return }
            let html = """
            <html><head><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"></head>
            <body style="margin:0;background:#0a0908;color:#fff;font-family:-apple-system,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;text-align:center">
            <p style="font-size:20px;font-weight:500;margin:0 0 8px">Нет связи с LIFERA</p>
            <p style="font-size:15px;opacity:.6;margin:0 24px 24px">Проверьте интернет и попробуйте ещё раз.</p>
            <a href="\(Config.startURL.absoluteString)" style="background:#f26a1b;color:#fff;text-decoration:none;padding:12px 28px;border-radius:999px;font-size:15px;font-weight:500">Повторить</a>
            </body></html>
            """
            webView.loadHTMLString(html, baseURL: nil)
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
