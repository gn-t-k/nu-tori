import Charts
import NuToriCore
import SwiftUI

struct GoalWeightChartView: View {
    let chart: GoalOverview.WeightChart
    let goal: Goal

    var body: some View {
        Chart {
            ForEach(pathPoints, id: \.offset) { point in
                LineMark(
                    x: .value("日", point.offset), y: .value("目標の道筋", point.kilograms),
                    series: .value("線", "目標の道筋")
                )
                .foregroundStyle(Color(.secondaryLabel))
                .lineStyle(StrokeStyle(lineWidth: 1.2, dash: [3, 3]))
                .accessibilityHidden(true)
            }
            ForEach(chart.trend, id: \.day) { trendDay in
                LineMark(
                    x: .value("日", offset(of: trendDay.day)),
                    y: .value("傾向", trendDay.kilograms),
                    series: .value("線", "傾向")
                )
                .foregroundStyle(Color.accentColor)
                .lineStyle(StrokeStyle(lineWidth: 2.5, lineCap: .round, lineJoin: .round))
                .accessibilityLabel("傾向 \(TimelineDayText.label(for: trendDay.day))")
                .accessibilityValue(WeightAmountText.kilograms(trendDay.kilograms))
            }
            if let last = chart.trend.last {
                PointMark(
                    x: .value("日", offset(of: last.day)), y: .value("傾向", last.kilograms)
                )
                .symbolSize(24)
                .foregroundStyle(Color.accentColor)
                .annotation(
                    position: .trailing, spacing: 4,
                    overflowResolution: .init(x: .fit(to: .chart), y: .fit(to: .chart))
                ) {
                    Text(String(format: "%.1f", last.kilograms))
                        .font(.caption2)
                        .monospacedDigit()
                        .foregroundStyle(.secondary)
                }
                .accessibilityHidden(true)
            }
        }
        .chartXScale(domain: 0...max(totalDays, 1))
        .chartYScale(domain: yDomain)
        .chartXAxis {
            AxisMarks(values: totalDays > 0 ? [0, totalDays] : [0]) { value in
                AxisValueLabel(anchor: value.index == 0 ? .topLeading : .topTrailing) {
                    if let offset = value.as(Int.self) {
                        Text(axisLabel(offset))
                            .font(.caption2)
                            .monospacedDigit()
                    }
                }
            }
        }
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
        // DESIGN.md の Typography（Dynamic Type に従う）に従わず、目盛りの文字は xxxLarge で止める。伸ばすと目盛りが重なって読めないため
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
    }

    private struct PathPoint {
        let offset: Int
        let kilograms: Double
    }

    private var totalDays: Int {
        chart.days.lowerBound.distance(to: chart.days.upperBound)
    }

    private var pathPoints: [PathPoint] {
        let start =
            goal.direction.weightChange == nil
            ? goal.targetWeightKilograms : goal.startingWeightTrendKilograms
        return [
            PathPoint(offset: 0, kilograms: start),
            PathPoint(offset: max(totalDays, 1), kilograms: goal.targetWeightKilograms),
        ]
    }

    private func offset(of day: CalendarDay) -> Int {
        chart.days.lowerBound.distance(to: day)
    }

    private func axisLabel(_ offset: Int) -> String {
        if offset > 0, goal.direction.weightChange == nil {
            return "今日"
        }
        let day = chart.days.lowerBound.advanced(by: offset)
        return "\(day.month)月\(day.day)日"
    }

    private var yDomain: ClosedRange<Double> {
        let values = chart.trend.map(\.kilograms) + pathPoints.map(\.kilograms)
        guard let low = values.min(), let high = values.max() else { return 0...1 }
        let middle = (low + high) / 2
        let half = max((high - low) / 2 + 0.3, 0.5)
        return (middle - half)...(middle + half)
    }
}
