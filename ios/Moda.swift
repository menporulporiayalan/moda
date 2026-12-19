import SwiftUI
import WebKit

@main
struct ModaApp: App {
    var body: some Scene {
        WindowGroup {
            if let host = Bundle.main.object(forInfoDictionaryKey: "ModaHost") as? String, !host.isEmpty {
                if host.range(of: #"^[a-z0-9-]+(\.[a-z0-9-]+)+$"#, options: .regularExpression) != nil,
                   let url = URL(string: "https://\(host)/") {
                    Wardrobe(url: url)
                } else {
                    Text("Invalid wardrobe server configuration.")
                }
            } else if let url = Bundle.main.url(forResource: "preview", withExtension: "html") {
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
#if DEBUG && targetEnvironment(simulator)
        if ProcessInfo.processInfo.environment["MODA_SMOKE"] != nil {
            config.websiteDataStore = .nonPersistent()
        }
#endif
        if document.isFileURL { WardrobeStore().configure(config.userContentController) }
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.uiDelegate = self
        view = web
        openWardrobe(web)
    }

    private func openWardrobe(_ web: WKWebView) {
        if document.isFileURL {
            web.loadFileURL(document, allowingReadAccessTo: document)
        } else {
            web.load(URLRequest(url: document))
        }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        guard (error as NSError).code != NSURLErrorCancelled, presentedViewController == nil else { return }
        let alert = UIAlertController(title: "Wardrobe unavailable", message: "Check your connection and try again.", preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Retry", style: .default) { [weak self] _ in self?.openWardrobe(webView) })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else {
            decisionHandler(.cancel)
            return
        }
        if url == document || (document.isFileURL && url.isFileURL && url.standardizedFileURL == document.standardizedFileURL) {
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
        alert.addAction(UIAlertAction(title: "Continue", style: .default) { _ in completionHandler(true) })
        present(alert, animated: true)
    }

#if DEBUG && targetEnvironment(simulator)
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard Bundle.main.bundleIdentifier == "com.menporulporiayalan.moda.smoke",
              let phase = ProcessInfo.processInfo.environment["MODA_SMOKE"],
              ["save", "restore"].contains(phase) else { return }
        let js = """
        (() => {
          const click = action => document.querySelector('[data-act="'+action+'"]').click();
          click('Wardrobe');
          if (!document.querySelector('.pieces article')) throw Error('Empty wardrobe');
          const fav = () => document.querySelector('[data-act="fav0"]').getAttribute('aria-pressed');
          if ('\(phase)' === 'save') {
            if (fav() === 'false') click('fav0');
            click('fav0');
          }
          if (fav() !== 'false') throw Error('Favourite missing');
          click('add');
          if (!document.querySelector('input[type=file]')) throw Error('No photo picker');
          click('Outfits'); click('shuffle'); click('Calendar'); click('Reports');
          if (!document.querySelector('.gallery')) throw Error('Missing reports');
          return 'ok';
        })()
        """
        webView.evaluateJavaScript(js) { result, error in
            let output = (result as? String) ?? String(describing: error)
            let path = URL.documentsDirectory.appendingPathComponent("smoke-" + phase)
            try? output.write(to: path, atomically: true, encoding: .utf8)
        }
    }
#endif

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        openWardrobe(webView)
    }
}
// Mirror the app's WebKit keys into Application Support so bundle relocation
// cannot orphan data. Never accept paths or remote frames from script.
final class WardrobeStore: NSObject, WKScriptMessageHandler {
    private var file: URL {
        URL.applicationSupportDirectory.appendingPathComponent("wardrobe.json")
    }
    private var values: [String: String] = [:]

    func configure(_ controller: WKUserContentController) {
        if let data = try? Data(contentsOf: file),
           let stored = try? JSONDecoder().decode([String: String].self, from: data) {
            values = stored
        }
        let payload = (try? JSONEncoder().encode(values)) ?? Data("{}".utf8)
        let script = """
        (() => {
          const backup = \(String(decoding: payload, as: UTF8.self));
          const storage = window.localStorage;
          const owned = key => /^(moda-|drape-)/.test(key);
          // Only seed an empty store after bundle relocation. A missing
          // individual key can represent an intentional deletion.
          if (!Object.keys(storage).some(owned)) {
            const seeded = [];
            try {
              for (const [key,value] of Object.entries(backup)) {
                storage.setItem(key,value);
                seeded.push(key);
              }
            } catch (error) {
              for (const key of seeded) storage.removeItem(key);
              return;
            }
          }
          let pending = false;
          const mirror = () => {
            if (pending) return;
            pending = true;
            queueMicrotask(() => {
              pending = false;
              const snapshot = Object.fromEntries(Object.keys(storage)
                .filter(owned).map(key => [key,storage.getItem(key)]));
              window.webkit.messageHandlers.wardrobe.postMessage(snapshot);
            });
          };
          for (const op of ['setItem','removeItem','clear']) {
            const original = Storage.prototype[op];
            Storage.prototype[op] = function(...args) {
              original.apply(this,args);
              if (this === storage) mirror();
            };
          }
          mirror();
        })();
        """
        controller.add(self, name: "wardrobe")
        controller.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url?.isFileURL == true,
              let snapshot = message.body as? [String: String],
              snapshot.keys.allSatisfy({ $0.hasPrefix("moda-") || $0.hasPrefix("drape-") }),
              snapshot != values else { return }
        do {
            try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
            try JSONEncoder().encode(snapshot).write(to: file, options: [.atomic, .completeFileProtection])
            values = snapshot
        } catch {
            NSLog("Wardrobe backup unavailable")
        }
    }
}
