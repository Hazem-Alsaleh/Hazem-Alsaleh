import WidgetKit
import SwiftUI

// Home-screen and lock-screen widget: the next prayer with a live countdown, and that day's times.
// The app writes 30 days of times (epoch ms + a label already formatted in the app's language)
// to the shared App Group, so the widget never calculates anything.

private let appGroup = "group.com.hazemalsaleh.salati"
private let band = Color(red: 13 / 255, green: 82 / 255, blue: 88 / 255)
private let cellOn = Color(red: 31 / 255, green: 143 / 255, blue: 136 / 255)
private let gold = Color(red: 245 / 255, green: 196 / 255, blue: 81 / 255)

struct WItem: Decodable { let p: String; let n: String; let t: Double; let l: String }
struct WDay: Decodable { let k: String; let d: String; let items: [WItem] }
struct WData: Decodable {
    let rtl: Bool
    let app: String
    let next: String
    let open: String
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
}

/// The next prayer after `date` (sunrise is listed but is not a prayer).
private func entry(at date: Date, _ data: WData?) -> PrayerEntry {
    let ms = date.timeIntervalSince1970 * 1000
    if let data {
        for day in data.days {
            for (i, it) in day.items.enumerated() where it.t > ms && it.p != "sunrise" {
                return PrayerEntry(date: date, data: data, day: day, next: it, nextIndex: i)
            }
        }
    }
    return PrayerEntry(date: date, data: data, day: nil, next: nil, nextIndex: -1)
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> PrayerEntry {
        PrayerEntry(date: Date(), data: nil, day: nil, next: nil, nextIndex: -1)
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
                    HStack(spacing: 2) {
                        ForEach(Array(day.items.enumerated()), id: \.offset) { i, it in
                            VStack(spacing: 1) {
                                Text(it.n).font(.caption2).opacity(0.8)
                                Text(it.l).font(.caption.bold())
                            }
                            .lineLimit(1).minimumScaleFactor(0.6)
                            .frame(maxWidth: .infinity).padding(.vertical, 4)
                            .background(RoundedRectangle(cornerRadius: 8).fill(i == entry.nextIndex ? cellOn : Color.clear))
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
        .description("The next prayer and today's times")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline])
    }
}

@main
struct SalatiWidgetBundle: WidgetBundle {
    var body: some Widget {
        SalatiWidget()
    }
}
