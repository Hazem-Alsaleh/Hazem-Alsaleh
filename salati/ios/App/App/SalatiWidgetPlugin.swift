import Foundation
import Capacitor
import WidgetKit

/// Receives the widget data (JSON prepared by the web app), stores it in the shared
/// App Group and asks WidgetKit to redraw; hands the app the prayers logged in the widget.
/// Registered in MainViewController.
@objc(SalatiWidgetPlugin)
public class SalatiWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SalatiWidgetPlugin"
    public let jsName = "SalatiWidget"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takeLog", returnType: CAPPluginReturnPromise)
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
        store.set(Self.withPending(data, store), forKey: "data")
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    /// The prayers tapped in the widget since the last call, oldest first; the queue is emptied.
    @objc func takeLog(_ call: CAPPluginCall) {
        let store = UserDefaults(suiteName: Self.appGroup)
        let log = store?.string(forKey: "log") ?? "[]"
        store?.removeObject(forKey: "log")
        call.resolve(["log": log])
    }

    /// New data from the app, with the taps it has not collected yet laid over it.
    static func withPending(_ data: String, _ store: UserDefaults) -> String {
        guard let l = store.string(forKey: "log")?.data(using: .utf8),
              let log = (try? JSONSerialization.jsonObject(with: l)) as? [[String: Any]], !log.isEmpty,
              let raw = data.data(using: .utf8),
              var root = (try? JSONSerialization.jsonObject(with: raw)) as? [String: Any],
              var days = root["days"] as? [[String: Any]] else { return data }
        for e in log {
            guard let k = e["k"] as? String, let p = e["p"] as? String, let ns = e["s"] as? String,
                  let d = days.firstIndex(where: { $0["k"] as? String == k }),
                  var items = days[d]["items"] as? [[String: Any]],
                  let i = items.firstIndex(where: { $0["p"] as? String == p }) else { continue }
            let cur = items[i]["s"] as? String ?? ""
            // as the app will apply it: on time only to an unlogged prayer, a clear only to one logged on time
            if (ns == "ontime" && cur.isEmpty) || (ns.isEmpty && cur == "ontime") {
                items[i]["s"] = ns
                days[d]["items"] = items
            }
        }
        root["days"] = days
        guard let out = try? JSONSerialization.data(withJSONObject: root), let s = String(data: out, encoding: .utf8) else { return data }
        return s
    }
}
