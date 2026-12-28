import UIKit
import WebKit
import UserNotifications
import Capacitor

class MainViewController: CAPBridgeViewController {
    // The app is for children, so it sends nothing to other companies (see analytics.js). A
    // page script can only refuse a tag after WebKit may already have requested it, so the
    // requests are blocked here.
    private static let blockRules = """
    [{"trigger": {"url-filter": "googletagmanager\\\\.com"}, "action": {"type": "block"}},
     {"trigger": {"url-filter": "google-analytics\\\\.com"}, "action": {"type": "block"}},
     {"trigger": {"url-filter": "analytics\\\\.google\\\\.com"}, "action": {"type": "block"}},
     {"trigger": {"url-filter": "fonts\\\\.googleapis\\\\.com"}, "action": {"type": "block"}},
     {"trigger": {"url-filter": "fonts\\\\.gstatic\\\\.com"}, "action": {"type": "block"}},
     {"trigger": {"url-filter": "accounts\\\\.google\\\\.com"}, "action": {"type": "block"}},
     {"trigger": {"url-filter": "api\\\\.qrserver\\\\.com"}, "action": {"type": "block"}},
     {"trigger": {"url-filter": "api\\\\.dicebear\\\\.com"}, "action": {"type": "block"}}]
    """

    override func viewDidLoad() {
        // super.viewDidLoad() starts loading the site, so it waits until the rules are in place.
        WKContentRuleListStore.default().compileContentRuleList(
            forIdentifier: "no-third-parties", encodedContentRuleList: Self.blockRules
        ) { [weak self] rules, error in
            if let rules = rules {
                self?.webView?.configuration.userContentController.add(rules)
            } else {
                CAPLog.print("Could not block third parties: \(String(describing: error))")
            }
            self?.startSite()
        }
    }

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(RemindersPlugin())
        bridge?.registerPluginInstance(IAPPlugin())
    }

    private func startSite() {
        super.viewDidLoad()
        guard let scrollView = webView?.scrollView else { return }
        scrollView.alwaysBounceHorizontal = false
        scrollView.showsHorizontalScrollIndicator = false
    }
}

// A daily "time to code" notification, scheduled on the device. Nothing is sent to a server.
@objc(RemindersPlugin)
class RemindersPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "RemindersPlugin"
    let jsName = "Reminders"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "enable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "disable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise)
    ]
    private let requestId = "daily-coding-reminder"
    private var center: UNUserNotificationCenter { .current() }

    @objc func enable(_ call: CAPPluginCall) {
        let hour = min(max(call.getInt("hour") ?? 17, 0), 23)
        center.requestAuthorization(options: [.alert, .sound]) { granted, _ in
            guard granted else { return call.resolve(["on": false, "denied": true]) }
            let content = UNMutableNotificationContent()
            content.title = "Time to code! 🚀"
            content.body = "A short lesson keeps your streak going."
            content.sound = .default
            var time = DateComponents()
            time.hour = hour
            let trigger = UNCalendarNotificationTrigger(dateMatching: time, repeats: true)
            self.center.add(UNNotificationRequest(identifier: self.requestId, content: content, trigger: trigger)) { error in
                if let error = error { return call.reject(error.localizedDescription) }
                call.resolve(["on": true])
            }
        }
    }

    @objc func disable(_ call: CAPPluginCall) {
        center.removePendingNotificationRequests(withIdentifiers: [requestId])
        call.resolve(["on": false])
    }

    @objc func status(_ call: CAPPluginCall) {
        center.getPendingNotificationRequests { pending in
            call.resolve(["on": pending.contains { $0.identifier == self.requestId }])
        }
    }
}
