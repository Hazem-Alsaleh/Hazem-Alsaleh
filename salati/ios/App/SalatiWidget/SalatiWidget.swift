import WidgetKit
import SwiftUI
import AppIntents

// Home-screen and lock-screen widget: the next prayer with a live countdown, and that day's times.
// The app writes 30 days of times (epoch ms + a label already formatted in the app's language)
// to the shared App Group, so the widget never calculates anything.
// In the medium widget, tapping a prayer whose time has come logs it on time (a second tap clears it,
// like the check circle in the app). The tap shows at once and waits in a queue in the App Group
// ("log") until the app collects it.

private let appGroup = "group.com.hazemalsaleh.salati"
private let band = Color(red: 13 / 255, green: 82 / 255, blue: 88 / 255)
private let cellOn = Color(red: 31 / 255, green: 143 / 255, blue: 136 / 255)
private let gold = Color(red: 245 / 255, green: 196 / 255, blue: 81 / 255)

struct WItem: Decodable { let p: String; let n: String; let t: Double; let l: String; let s: String? }
struct WDay: Decodable { let k: String; let d: String; let items: [WItem] }
struct WData: Decodable {
    let rtl: Bool
    let app: String
    let next: String
    let open: String
    let done: String?
    let tap: String?
    let place: String
    let days: [WDay]
}

private func loadData() -> WData? {
    guard let s = UserDefaults(suiteName: appGroup)?.string(forKey: "data"), let d = s.data(using: .utf8) else { return nil }
    return try? JSONDecoder().decode(WData.self, from: d)
}

struct PrayerEntry: TimelineEntry {
    let date: Date
    let data: WData?
    let day: WDay?
    let next: WItem?
    let nextIndex: Int
    /// the row of times: the prayer day, Fajr to Fajr, so the day that is ending can still be logged until then
    let row: WDay?
    let rowNext: Int
}

/// The next prayer after `date` (sunrise is listed but is not a prayer).
private func entry(at date: Date, _ data: WData?) -> PrayerEntry {
    let ms = date.timeIntervalSince1970 * 1000
    if let data {
        for (d, day) in data.days.enumerated() {
            for (i, it) in day.items.enumerated() where it.t > ms && it.p != "sunrise" {
                let first = !day.items.prefix(i).contains { $0.p != "sunrise" }
                if first && d > 0 {
                    return PrayerEntry(date: date, data: data, day: day, next: it, nextIndex: i, row: data.days[d - 1], rowNext: -1)
                }
                return PrayerEntry(date: date, data: data, day: day, next: it, nextIndex: i, row: day, rowNext: i)
            }
        }
    }
    return PrayerEntry(date: date, data: data, day: nil, next: nil, nextIndex: -1, row: nil, rowNext: -1)
}

/// The status after a tap, as the app's check circle does it; nil when a tap changes nothing.
private func toggled(_ s: String) -> String? {
    s.isEmpty ? "ontime" : (s == "ontime" ? "" : nil)
}

/// Marks a logged prayer in the row: done, missed, or excused.
private func mark(_ s: String) -> String {
    s == "missed" ? "✗" : (s == "excused" ? "–" : "✓")
}

/// Logs a prayer from the widget (or clears it), shows it at once and queues it for the app.
private func logFromWidget(k: String, p: String) {
    guard p != "sunrise", let store = UserDefaults(suiteName: appGroup),
          let raw = store.string(forKey: "data")?.data(using: .utf8),
          var root = (try? JSONSerialization.jsonObject(with: raw)) as? [String: Any],
          var days = root["days"] as? [[String: Any]] else { return }
    let now = Date().timeIntervalSince1970 * 1000
    guard let d = days.firstIndex(where: { $0["k"] as? String == k }),
          var items = days[d]["items"] as? [[String: Any]],
          let i = items.firstIndex(where: { $0["p"] as? String == p }) else { return }
    let t = (items[i]["t"] as? NSNumber)?.doubleValue ?? .infinity
    guard t <= now, let ns = toggled(items[i]["s"] as? String ?? "") else { return }
    items[i]["s"] = ns
    days[d]["items"] = items
    root["days"] = days
    var log: [[String: Any]] = []
    if let l = store.string(forKey: "log")?.data(using: .utf8), let old = (try? JSONSerialization.jsonObject(with: l)) as? [[String: Any]] {
        log = old
    }
    log.append(["k": k, "p": p, "s": ns, "at": now])
    guard let out = try? JSONSerialization.data(withJSONObject: root), let outS = String(data: out, encoding: .utf8),
          let lo = try? JSONSerialization.data(withJSONObject: log), let loS = String(data: lo, encoding: .utf8) else { return }
    store.set(outS, forKey: "data")
    store.set(loS, forKey: "log")
}

struct LogPrayerIntent: AppIntent {
    static let title: LocalizedStringResource = "Log prayer"

    @Parameter(title: "Day")
    var k: String

    @Parameter(title: "Prayer")
    var p: String

    init() {}

    init(k: String, p: String) {
        self.k = k
        self.p = p
    }

    func perform() async throws -> some IntentResult {
        logFromWidget(k: k, p: p)
        return .result()
    }
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> PrayerEntry {
        PrayerEntry(date: Date(), data: nil, day: nil, next: nil, nextIndex: -1, row: nil, rowNext: -1)
    }

    func getSnapshot(in context: Context, completion: @escaping (PrayerEntry) -> Void) {
        completion(entry(at: Date(), loadData()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<PrayerEntry>) -> Void) {
        let data = loadData(), now = Date()
        var entries = [entry(at: now, data)]
        // a new entry just after each coming prayer, about two days ahead; then WidgetKit asks again
        if let data {
            let nowMs = now.timeIntervalSince1970 * 1000
            let times = data.days.flatMap { $0.items.filter { $0.p != "sunrise" }.map(\.t) }.filter { $0 > nowMs }.prefix(10)
            for t in times { entries.append(entry(at: Date(timeIntervalSince1970: t / 1000 + 1), data)) }
        }
        completion(Timeline(entries: entries, policy: .atEnd))
    }
}

struct SalatiWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: PrayerEntry

    var body: some View {
        content
            .environment(\.layoutDirection, (entry.data?.rtl ?? false) ? .rightToLeft : .leftToRight)
            .containerBackground(for: .widget) { family == .systemSmall || family == .systemMedium ? band : Color.clear }
    }

    /// One time in the row; a prayer whose time has come is a button that logs it (or clears it if logged on time).
    @ViewBuilder private func cell(_ it: WItem, _ i: Int, _ row: WDay, _ data: WData) -> some View {
        let st = it.p == "sunrise" ? "" : (it.s ?? "")
        let due = it.p != "sunrise" && it.t <= entry.date.timeIntervalSince1970 * 1000
        let extra: String = !st.isEmpty ? (data.done ?? "") : (due ? (data.tap ?? "") : "")
        let label: String = extra.isEmpty ? "\(it.n) \(it.l)" : "\(it.n) \(it.l), \(extra)"
        let face = VStack(spacing: 1) {
            Text(it.n).font(.caption2).opacity(0.8)
            if st.isEmpty {
                Text(it.l).font(.caption.bold())
            } else {
                Text(mark(st)).font(.caption.bold()).foregroundStyle(st == "missed" || st == "excused" ? Color.white.opacity(0.7) : gold)
            }
        }
        .lineLimit(1).minimumScaleFactor(0.6)
        .frame(maxWidth: .infinity).padding(.vertical, 4)
        .background {
            if i == entry.rowNext {
                RoundedRectangle(cornerRadius: 8).fill(cellOn)
            } else if due && st.isEmpty {
                RoundedRectangle(cornerRadius: 8).strokeBorder(Color.white.opacity(0.5), lineWidth: 1)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(label))
        if due && toggled(st) != nil {
            Button(intent: LogPrayerIntent(k: row.k, p: it.p)) { face }.buttonStyle(.plain)
        } else {
            face
        }
    }

    private func countdown(_ it: WItem) -> some View {
        Text(Date(timeIntervalSince1970: it.t / 1000), style: .timer).monospacedDigit()
    }

    @ViewBuilder private var content: some View {
        if let data = entry.data, let next = entry.next, let day = entry.day {
            switch family {
            case .accessoryInline:
                Text("\(next.n) \(next.l)")
            case .accessoryRectangular:
                VStack(alignment: .leading, spacing: 1) {
                    Text(data.next).font(.caption2).widgetAccentable()
                    Text("\(next.n) \(next.l)").font(.headline).lineLimit(1).minimumScaleFactor(0.7)
                    countdown(next).font(.caption)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            case .systemSmall:
                VStack(alignment: .leading, spacing: 2) {
                    Text(data.app).font(.caption.bold()).foregroundStyle(gold)
                    Text(data.next).font(.caption2).foregroundStyle(.white.opacity(0.75)).lineLimit(1)
                    Spacer(minLength: 0)
                    Text(next.n).font(.title2.bold()).lineLimit(1).minimumScaleFactor(0.6)
                    Text(next.l).font(.title3).lineLimit(1).minimumScaleFactor(0.6)
                    countdown(next).font(.caption).foregroundStyle(gold)
                    Text(data.place).font(.caption2).foregroundStyle(.white.opacity(0.7)).lineLimit(1)
                }
                .foregroundStyle(.white)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            default:
                VStack(alignment: .leading, spacing: 4) {
                    HStack {
                        Text(data.app).font(.caption.bold()).foregroundStyle(gold)
                        Spacer()
                        Text(data.place).font(.caption).foregroundStyle(.white.opacity(0.7)).lineLimit(1)
                    }
                    Text("\(data.next) · \(day.d)").font(.caption).foregroundStyle(.white.opacity(0.75)).lineLimit(1)
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        Text(next.n).font(.title2.bold()).lineLimit(1)
                        Text(next.l).font(.title3).lineLimit(1)
                        Spacer(minLength: 4)
                        countdown(next).font(.caption).foregroundStyle(gold).multilineTextAlignment(.trailing).frame(maxWidth: 90, alignment: .trailing)
                    }
                    Spacer(minLength: 0)
                    if let row = entry.row {
                        HStack(spacing: 2) {
                            ForEach(Array(row.items.enumerated()), id: \.offset) { i, it in
                                cell(it, i, row, data)
                            }
                        }
                    }
                }
                .foregroundStyle(.white)
            }
        } else {
            VStack(alignment: .leading, spacing: 4) {
                Text(entry.data?.app ?? String(localized: "Salati")).font(.headline).foregroundStyle(family == .systemSmall || family == .systemMedium ? gold : .primary)
                Text(entry.data?.open ?? String(localized: "Open Salati to set up prayer times")).font(.caption).lineLimit(3)
            }
            .foregroundStyle(family == .systemSmall || family == .systemMedium ? .white : .primary)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        }
    }
}

struct SalatiWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SalatiWidget", provider: Provider()) { entry in
            SalatiWidgetView(entry: entry)
        }
        .configurationDisplayName("Salati")
        .description("The next prayer and today's times. Tap a prayer to log it")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline])
    }
}

@main
struct SalatiWidgetBundle: WidgetBundle {
    var body: some Widget {
        SalatiWidget()
    }
}
