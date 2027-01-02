import Charts
import NuToriAPI
import NuToriCore
import SwiftUI

struct WeekRecapFoodChart: View {
    let recap: WeekRecap

    var body: some View {
        Chart {
            ForEach(recap.days, id: \.day) { day in
                if let kilocalories = Self.kilocalories(day.food) {
                    BarMark(
                        x: .value("曜日", recap.monday.distance(to: day.day)),
                        y: .value("食べた量", kilocalories), width: .fixed(18)
                    )
                    .foregroundStyle(Color.accentColor)
                    .clipShape(RoundedRectangle(cornerRadius: 3))
                    .accessibilityLabel(TimelineDayText.label(for: day.day))
                    .accessibilityValue(NutritionText.kilocalories(Int(kilocalories.rounded())))
                } else if day.food == .noMeals {
                    PointMark(
                        x: .value("曜日", recap.monday.distance(to: day.day)),
                        y: .value("食べた量", 0)
                    )
                    .symbolSize(0)
                    .accessibilityLabel(TimelineDayText.label(for: day.day))
                    .accessibilityValue("記録なし")
                }
            }
            if case .same(let amounts)? = recap.foodGuide {
                RuleMark(y: .value("1日の目安", amounts.energyKilocalories))
                    .foregroundStyle(Color(.secondaryLabel))
                    .lineStyle(Self.guideLine)
                    .accessibilityLabel("1日の目安")
                    .accessibilityValue(NutritionText.kilocalories(amounts.energyKilocalories))
            }
            if case .includingRest(_, let days)? = recap.foodGuide {
                ForEach(days, id: \.day) { guide in
                    let position = Double(recap.monday.distance(to: guide.day))
                    RuleMark(
                        xStart: .value("曜日", position - 0.5),
                        xEnd: .value("曜日", position + 0.5),
                        y: .value("1日の目安", guide.amounts.energyKilocalories)
                    )
                    .foregroundStyle(Color(.secondaryLabel))
                    .lineStyle(Self.guideLine)
                    .accessibilityLabel("\(TimelineDayText.label(for: guide.day))の1日の目安")
                    .accessibilityValue(
                        NutritionText.kilocalories(guide.amounts.energyKilocalories))
                }
            }
        }
        .chartXScale(domain: -0.5...6.5)
        .chartXAxis { WeekdayAxis.marks(monday: recap.monday) }
        .chartYAxis {
            AxisMarks(position: .leading, values: .automatic(desiredCount: 3)) { value in
                AxisGridLine()
                AxisValueLabel {
                    if let kilocalories = value.as(Double.self) {
                        Text(NutritionText.number(.exactly(kilocalories), of: .energyKcal))
                            .font(.caption2)
                            .monospacedDigit()
                    }
                }
            }
        }
        .frame(height: 140)
        .padding(.vertical, 8)
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
    }

    private static let guideLine = StrokeStyle(lineWidth: 1.2, dash: [3, 3])

    private static func kilocalories(_ food: DayFood) -> Double? {
        food.figures?.totals[.energyKcal].value
    }
}
