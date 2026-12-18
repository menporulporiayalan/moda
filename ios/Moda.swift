import SwiftUI
import WebKit

@main
struct ModaApp: App {
    var body: some Scene {
        WindowGroup {
            if let url = Bundle.main.url(forResource: "preview", withExtension: "html") {
                Wardrobe(url: url)
            } else {
                Text("Wardrobe unavailable. The app bundle is missing preview.html.")
            }
        }
    }
}

struct Wardrobe: UIViewControllerRepresentable {
    let url: URL

    func makeUIViewController(context: Context) -> Browser {
        let browser = Browser()
        browser.document = url
        return browser
    }

    func updateUIViewController(_ controller: Browser, context: Context) {}
}

final class Browser: UIViewController, WKNavigationDelegate, WKUIDelegate {
    var document: URL!

    override func loadView() {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.uiDelegate = self
        view = web
        web.loadFileURL(document, allowingReadAccessTo: document)
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else {
            decisionHandler(.cancel)
            return
        }
        if url.isFileURL && url.standardizedFileURL == document.standardizedFileURL {
            decisionHandler(.allow)
            return
        }
        decisionHandler(.cancel)
        if action.navigationType == .linkActivated, url.scheme == "https",
           url.host != nil, url.user == nil, url.password == nil {
            UIApplication.shared.open(url)
        }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard frame.isMainFrame, presentedViewController == nil else {
            completionHandler(false)
            return
        }
        let alert = UIAlertController(title: message, message: nil, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "Delete", style: .destructive) { _ in completionHandler(true) })
        present(alert, animated: true)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.loadFileURL(document, allowingReadAccessTo: document)
    }
}
