import Foundation
import NuToriCore
import SwiftUI
import WidgetKit

struct TodayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: TodayGlance.widgetKind, provider: TodayProvider()) { entry in
            TodayWidgetView(ring: entry.ring)
        }
        .configurationDisplayName("今日の1日の丸")
        .description("今日食べた量と、1日の目安まであと何 kcal かを見て、撮る・体重の記録を始められます。")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular])
    }
}

struct TodayEntry: TimelineEntry {
    let date: Date
    let ring: TodayGlance.Ring
}

struct TodayProvider: TimelineProvider {
    func placeholder(in context: Context) -> TodayEntry {
        TodayEntry(date: .now, ring: .empty)
    }

    func getSnapshot(in context: Context, completion: @escaping (TodayEntry) -> Void) {
        completion(entries(from: .now)[0])
    }

    func getTimeline(
        in context: Context, completion: @escaping (WidgetKit.Timeline<TodayEntry>) -> Void
    ) {
        completion(WidgetKit.Timeline(entries: entries(from: .now), policy: .atEnd))
    }

    private func entries(from now: Date) -> [TodayEntry] {
        let calendar = Calendar.current
        let glance =
            TodayGlance.sharedFile
            .flatMap { try? Data(contentsOf: $0) }
            .flatMap { try? JSONDecoder().decode(TodayGlance.self, from: $0) }
        let nextMidnight =
            calendar.date(byAdding: .day, value: 1, to: calendar.startOfDay(for: now)) ?? now
        return [now, nextMidnight].map { date in
            TodayEntry(
                date: date,
                ring: glance?.ring(on: CalendarDay(containing: date, in: calendar.timeZone))
                    ?? .empty)
        }
    }
}
