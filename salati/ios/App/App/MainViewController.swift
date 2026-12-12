import UIKit
import Capacitor

/// The app's web view controller (set in Main.storyboard); registers the local widget plugin.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(SalatiWidgetPlugin())
    }
}
