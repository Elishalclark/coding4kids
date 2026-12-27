import UIKit
import WebKit
import Capacitor

class MainViewController: CAPBridgeViewController {
    // The app loads no Google analytics (see analytics.js). The page's script can only refuse
    // the tag after WebKit may already have requested it, so the request is blocked here too.
    private static let blockRules = """
    [{"trigger": {"url-filter": "googletagmanager\\\\.com"}, "action": {"type": "block"}},
     {"trigger": {"url-filter": "google-analytics\\\\.com"}, "action": {"type": "block"}},
     {"trigger": {"url-filter": "analytics\\\\.google\\\\.com"}, "action": {"type": "block"}}]
    """

    override func viewDidLoad() {
        // super.viewDidLoad() starts loading the site, so it waits until the rules are in place.
        WKContentRuleListStore.default().compileContentRuleList(
            forIdentifier: "no-analytics", encodedContentRuleList: Self.blockRules
        ) { [weak self] rules, error in
            if let rules = rules {
                self?.webView?.configuration.userContentController.add(rules)
            } else {
                CAPLog.print("Could not block analytics: \(String(describing: error))")
            }
            self?.startSite()
        }
    }

    private func startSite() {
        super.viewDidLoad()
        guard let scrollView = webView?.scrollView else { return }
        scrollView.alwaysBounceHorizontal = false
        scrollView.showsHorizontalScrollIndicator = false
    }
}
