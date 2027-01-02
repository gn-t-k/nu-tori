import NuToriCore
import SwiftUI

struct DayListView: View {
    let days: ArraySlice<Timeline.Day>
    let average: RecentDaysAverage?
    let choose: (CalendarDay) -> Void

    var body: some View {
        VStack(spacing: 0) {
            if let average {
                averageView(average)
                Divider()
            }
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 0) {
                    ForEach(days, id: \.day) { day in
                        if day.day.day == 1 || day.day == days.first?.day {
                            monthHeading(day.day)
                        }
                        row(day)
                    }
                }
                .padding(.vertical, 8)
                .onGeometryChange(for: CGFloat.self, of: \.size.height) { contentHeight = $0 }
            }
            .defaultScrollAnchor(.bottom)
            .frame(maxHeight: min(maxHeight, contentHeight))
        }
        .background(Color(.secondarySystemGroupedBackground))
        .clipShape(UnevenRoundedRectangle(topLeadingRadius: 20, topTrailingRadius: 20))
    }

    @State private var contentHeight = CGFloat.infinity
    @ScaledMetric(relativeTo: .subheadline) private var maxHeight: CGFloat = 6.5 * 52

    private func averageView(_ average: RecentDaysAverage) -> some View {
        VStack(alignment: .leading) {
            Text(average.title)
                .font(.footnote)
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .firstTextBaseline) {
                    averageFigures(average)
                }
                .lineLimit(1)
                VStack(alignment: .leading) {
                    averageFigures(average)
                }
                .fixedSize(horizontal: false, vertical: true)
            }
            .font(.subheadline)
            .monospacedDigit()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding()
        // スクロールの外に置くので、いちばん大きな文字のままだと高さを取り、日の行が見えなくなる
        .dynamicTypeSize(...DynamicTypeSize.accessibility2)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(
            [average.title, average.kilocalories, average.comparison].compactMap(\.self)
                .joined(separator: "、")
        )
        .accessibilityIdentifier("day-list-average")
    }

    @ViewBuilder private func averageFigures(_ average: RecentDaysAverage) -> some View {
        Text(average.kilocalories)
            .fontWeight(.semibold)
        if let comparison = average.comparison {
            Text(comparison)
        }
    }

    private func monthHeading(_ day: CalendarDay) -> some View {
        Text("\(day.month)月")
            .font(.footnote)
            .foregroundStyle(.secondary)
            .padding([.horizontal, .top])
            .accessibilityAddTraits(.isHeader)
    }

    private func row(_ day: Timeline.Day) -> some View {
        let weight = day.representativeWeight.map {
            WeightAmountText.kilograms($0.record.kilograms)
        }
        let kilocalories =
            day.food == .noMeals
            ? nil : NutritionText.amount(day.food.eatenKilocalories, of: .energyKcal)
        let breakdown = day.intake.breakdown
        let name = Text(TimelineDayText.dayOfMonth(for: day.day))
        let eatenText = Text(kilocalories ?? "記録なし")
        let weightText = Text(weight ?? "体重なし")
            .font(.footnote)
            .foregroundStyle(.secondary)
        return Button {
            choose(day.day)
        } label: {
            VStack(alignment: .leading, spacing: 4) {
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    ViewThatFits(in: .horizontal) {
                        HStack(alignment: .firstTextBaseline, spacing: 12) {
                            name
                            Spacer(minLength: 0)
                            eatenText
                            ZStack(alignment: .trailing) {
                                widestWeight.hidden()
                                weightText
                            }
                        }
                        .lineLimit(1)
                        VStack(alignment: .leading, spacing: 4) {
                            name
                            eatenText
                            weightText
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    Image(systemName: "chevron.right")
                        .font(.footnote.weight(.semibold))
                        .foregroundStyle(.secondary)
                }
                switch breakdown {
                case .againstGuide(let bar, _): IntakeBarView(day: bar)
                case .amounts(let eaten, let afterAdding):
                    if day.food != .noMeals {
                        PFCAmountsView(eaten: eaten, afterAdding: afterAdding)
                    }
                }
            }
            .font(.subheadline)
            .monospacedDigit()
            .padding(.horizontal)
            .padding(.vertical, 6)
            .frame(minHeight: 52)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(TimelineDayText.label(for: day.day))
        .accessibilityValue(
            [
                "食べた量 \(kilocalories ?? "記録なし")",
                spoken(breakdown, of: day.food),
                "体重 \(weight ?? "記録なし")",
            ].compactMap(\.self).joined(separator: "、")
        )
        .accessibilityHint("日のまとめを開きます")
        .accessibilityIdentifier("day-row-\(TimelineDayText.startedOn(for: day.day))")
    }

    private func spoken(_ breakdown: DayIntake.Breakdown, of food: DayFood) -> String? {
        switch breakdown {
        case .againstGuide(let bar, _): bar.guideFraction.map { _ in "1日の目安を超えた" }
        case .amounts(let eaten, _): food == .noMeals ? nil : eaten.spokenPFC
        }
    }

    private var widestWeight: Text {
        Text(verbatim: "100.0 kg").font(.footnote)
    }
}
