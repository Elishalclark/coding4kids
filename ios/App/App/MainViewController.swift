import UIKit
import Capacitor

class MainViewController: CAPBridgeViewController {
    override func viewDidLoad() {
        super.viewDidLoad()
        guard let scrollView = webView?.scrollView else { return }
        scrollView.alwaysBounceHorizontal = false
        scrollView.showsHorizontalScrollIndicator = false
        // Lock scrolling to whichever axis the gesture started on, so a mostly-vertical
        // swipe can't also drag the page a few points sideways.
        scrollView.isDirectionalLockEnabled = true
    }
}
