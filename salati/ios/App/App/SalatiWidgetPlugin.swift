import Foundation
import Capacitor
import WidgetKit

/// Receives the widget data (JSON prepared by the web app), stores it in the shared
/// App Group and asks WidgetKit to redraw. Registered in MainViewController.
@objc(SalatiWidgetPlugin)
public class SalatiWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SalatiWidgetPlugin"
    public let jsName = "SalatiWidget"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise)
    ]
    static let appGroup = "group.com.hazemalsaleh.salati"

    @objc func update(_ call: CAPPluginCall) {
        guard let data = call.getString("data"), data.utf8.count < 200_000 else {
            call.reject("bad data")
            return
        }
        guard let store = UserDefaults(suiteName: Self.appGroup) else {
            call.reject("app group unavailable")
            return
        }
        store.set(data, forKey: "data")
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}
