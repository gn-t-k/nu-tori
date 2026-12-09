import Charts
import NuToriCore
import SwiftUI

struct WeekRecapWeightChart: View {
    let recap: WeekRecap

    var body: some View {
        Chart {
            ForEach(goalPathPoints, id: \.offset) { point in
                LineMark(
                    x: .value("曜日", point.offset), y: .value("目標の道筋", point.kilograms),
                    series: .value("線", "目標の道筋")
                )
                .foregroundStyle(Color(.secondaryLabel))
                .lineStyle(StrokeStyle(lineWidth: 1.2, dash: [3, 3]))
                .accessibilityHidden(true)
            }
            ForEach(trendDays, id: \.day) { trendDay in
                LineMark(
                    x: .value("曜日", offset(of: trendDay.day)),
                    y: .value("傾向", trendDay.kilograms),
                    series: .value("線", "傾向")
                )
                .foregroundStyle(Color.accentColor)
                .lineStyle(StrokeStyle(lineWidth: 2.5, lineCap: .round, lineJoin: .round))
                .accessibilityLabel("傾向 \(TimelineDayText.label(for: trendDay.day))")
                .accessibilityValue(WeightAmountText.kilograms(trendDay.kilograms))
            }
            ForEach(recordedDays, id: \.day) { day in
                PointMark(
                    x: .value("曜日", offset(of: day.day)),
                    y: .value("体重", day.kilograms)
                )
                .symbolSize(30)
                .foregroundStyle(Color(.secondaryLabel))
                .accessibilityLabel("体重 \(TimelineDayText.label(for: day.day))")
                .accessibilityValue(WeightAmountText.kilograms(day.kilograms))
            }
        }
        .chartXScale(domain: -0.5...6.5)
        // Charts の印の annotation はこの画面では描かれないので、線の端の名前は重ねた層に置く
        .chartOverlay { proxy in
            GeometryReader { geometry in
                if let plotFrame = proxy.plotFrame {
                    let origin = geometry[plotFrame].origin
                    ForEach(endLabels, id: \.name) { label in
                        if let point = proxy.position(for: (label.offset, label.kilograms)) {
                            Text(label.name)
                                .font(.caption2)
                                .foregroundStyle(.secondary)
                                .fixedSize()
                                .frame(width: Self.endLabelWidth, alignment: .trailing)
                                .position(
                                    x: origin.x + point.x - Self.endLabelWidth / 2,
                                    y: origin.y + point.y + (label.isAbove ? -10 : 10))
                        }
                    }
                }
            }
            .accessibilityHidden(true)
        }
        .chartYScale(domain: yDomain)
        .chartXAxis { WeekdayAxis.marks(monday: recap.monday) }
        .chartYAxis {
            AxisMarks(position: .leading, values: .automatic(desiredCount: 3)) { value in
                AxisGridLine()
                AxisValueLabel {
                    if let kilograms = value.as(Double.self) {
                        Text(String(format: "%.1f", kilograms))
                            .font(.caption2)
                            .monospacedDigit()
                    }
                }
            }
        }
        .frame(height: 160)
        .padding(.vertical, 8)
        // DESIGN.md の Typography（Dynamic Type に従う）に従わず、目盛りの文字は xxxLarge で止める。伸ばすと曜日が重なって読めないため
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
    }

    private static let endLabelWidth: CGFloat = 60

    private struct EndLabel {
        let name: String
        let offset: Int
        let kilograms: Double
        let isAbove: Bool
    }

    private var endLabels: [EndLabel] {
        guard let trendEnd = trendDays.last, let goalEnd = goalPathPoints.last else { return [] }
        let trendIsAbove = trendEnd.kilograms >= goalEnd.kilograms
        return [
            EndLabel(
                name: "傾向", offset: offset(of: trendEnd.day), kilograms: trendEnd.kilograms,
                isAbove: trendIsAbove),
            EndLabel(
                name: "目標", offset: goalEnd.offset, kilograms: goalEnd.kilograms,
                isAbove: !trendIsAbove),
        ]
    }

    private struct PathPoint {
        let offset: Int
        let kilograms: Double
    }

    private struct RecordedDay {
        let day: CalendarDay
        let kilograms: Double
    }

    private var goalPathPoints: [PathPoint] {
        guard let first = recap.days.first?.day, let last = recap.days.last?.day else { return [] }
        return [
            PathPoint(offset: offset(of: first), kilograms: recap.weight.goalPath.firstKilograms),
            PathPoint(offset: offset(of: last), kilograms: recap.weight.goalPath.lastKilograms),
        ]
    }

    private var trendDays: [WeightTrend.Day] {
        switch recap.weight.trendLine {
        case .drawn(let days): days
        case .tooFewRecordedDays: []
        }
    }

    private var recordedDays: [RecordedDay] {
        recap.days.compactMap { day in
            day.weightKilograms.map { RecordedDay(day: day.day, kilograms: $0) }
        }
    }

    private func offset(of day: CalendarDay) -> Int {
        recap.monday.distance(to: day)
    }

    private var yDomain: ClosedRange<Double> {
        let values =
            recordedDays.map(\.kilograms) + trendDays.map(\.kilograms)
            + goalPathPoints.map(\.kilograms)
        guard let low = values.min(), let high = values.max() else { return 0...1 }
        let middle = (low + high) / 2
        let half = max((high - low) / 2 + 0.2, 0.5)
        return (middle - half)...(middle + half)
    }
}
