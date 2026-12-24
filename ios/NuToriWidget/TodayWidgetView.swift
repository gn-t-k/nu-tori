import AppIntents
import NuToriCore
import SwiftUI
import WidgetKit

struct TodayWidgetView: View {
    let ring: TodayGlance.Ring

    var body: some View {
        content
            .containerBackground(for: .widget) {
                Color(.systemBackground)
            }
            .widgetURL(URL(string: "nu-tori://today"))
    }

    @Environment(\.widgetFamily) private var family

    @ViewBuilder private var content: some View {
        switch family {
        case .accessoryCircular:
            circular
        case .systemMedium:
            HStack(spacing: 16) {
                glance
                    .frame(maxWidth: .infinity)
                VStack(spacing: 12) {
                    startButton(StartCameraIntent()) {
                        Label("撮る", systemImage: "camera")
                    }
                    startButton(StartWeightEntryIntent()) {
                        Label {
                            Text("体重")
                        } icon: {
                            weightScale
                        }
                    }
                }
                .frame(maxWidth: .infinity)
            }
        case .systemSmall:
            glance
        // swiftlint:disable:next no_default_in_switch - WidgetFamily は WidgetKit の型で、置けない大きさも case に並ぶ
        default:
            glance
        }
    }

    private var glance: some View {
        VStack(spacing: 8) {
            ringWithCenter(diameter: 100, lineWidth: 10)
            if !ring.hasWeightRecord {
                Label {
                    Text("体重 未記録")
                } icon: {
                    weightScale
                }
                .font(.caption2)
                .foregroundStyle(.secondary)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("今日の1日の丸")
        .accessibilityValue(accessibilityValue)
    }

    private var circular: some View {
        ZStack {
            AccessoryWidgetBackground()
            GeometryReader { proxy in
                DayRingView(
                    arcs: ring.arcs, exceedsDailyGuide: ring.exceedsDailyGuide,
                    diameter: min(proxy.size.width, proxy.size.height), lineWidth: 5,
                    background: .clear)
            }
            VStack(spacing: 0) {
                if let lead = ring.remainder.lead {
                    Text(lead)
                        .font(.caption2)
                }
                Text(ring.remainder.number)
                    .font(.headline)
                    .monospacedDigit()
                    .minimumScaleFactor(0.5)
            }
            .padding(8)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("今日の1日の丸")
        .accessibilityValue(accessibilityValue)
    }

    private func ringWithCenter(diameter: CGFloat, lineWidth: CGFloat) -> some View {
        DayRingView(
            arcs: ring.arcs, exceedsDailyGuide: ring.exceedsDailyGuide, diameter: diameter,
            lineWidth: lineWidth, background: Color(.systemBackground)
        )
        .overlay {
            VStack(spacing: 0) {
                if let lead = ring.remainder.lead {
                    Text(lead)
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                }
                Text(ring.remainder.number)
                    .font(.title3)
                    .fontWeight(.semibold)
                    .monospacedDigit()
                    .minimumScaleFactor(0.6)
                Text(ring.remainder.unit)
                    .font(.caption2)
                    .foregroundStyle(.secondary)
            }
            .lineLimit(1)
            .padding(lineWidth * 1.5)
        }
    }

    private func startButton<I: AppIntent>(_ intent: I, @ViewBuilder label: () -> some View)
        -> some View
    {
        Button(intent: intent) {
            label()
                .font(.headline)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .frame(maxWidth: .infinity, minHeight: 44)
                .foregroundStyle(.tint)
                .background(Color(.tertiarySystemFill), in: Capsule())
        }
        .buttonStyle(.plain)
    }

    private var weightScale: some View {
        Image("WeightScale")
            .resizable()
            .scaledToFit()
            .frame(width: 14, height: 14)
    }

    private var accessibilityValue: String {
        let remainder = ring.remainder
        return [
            [remainder.lead, remainder.number, remainder.unit].compactMap(\.self).joined(
                separator: " "),
            ring.hasWeightRecord ? "体重の記録あり" : "体重の記録なし",
        ].joined(separator: "、")
    }
}

#if DEBUG
    #Preview("小", as: .systemSmall) {
        TodayWidget()
    } timeline: {
        TodayEntry(
            date: .now,
            ring: TodayGlance.Ring(
                arcs: DayRing.Arcs(protein: 0.1, fat: 0.225, carbohydrate: 0.175),
                exceedsDailyGuide: false, remainingKilocalories: 925, eatenKilocalories: nil,
                hasWeightRecord: true))
    }

    #Preview("中", as: .systemMedium) {
        TodayWidget()
    } timeline: {
        TodayEntry(
            date: .now,
            ring: TodayGlance.Ring(
                arcs: DayRing.Arcs(protein: 0.1, fat: 0.225, carbohydrate: 0.175),
                exceedsDailyGuide: false, remainingKilocalories: 925, eatenKilocalories: nil,
                hasWeightRecord: false))
    }

    #Preview("ロック画面", as: .accessoryCircular) {
        TodayWidget()
    } timeline: {
        TodayEntry(
            date: .now,
            ring: TodayGlance.Ring(
                arcs: DayRing.Arcs(protein: 0.1, fat: 0.225, carbohydrate: 0.175),
                exceedsDailyGuide: false, remainingKilocalories: 925, eatenKilocalories: nil,
                hasWeightRecord: true))
    }
#endif
