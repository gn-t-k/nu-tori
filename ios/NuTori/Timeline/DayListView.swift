import NuToriCore
import SwiftUI

struct DayListView: View {
    let days: [Timeline.Day]
    let today: CalendarDay
    let shownDay: CalendarDay
    let choose: (CalendarDay) -> Void

    var body: some View {
        VStack(spacing: 0) {
            PFCLegend()
                .frame(maxWidth: .infinity, alignment: .trailing)
                .padding([.horizontal, .top])
            ScrollView {
                LazyVStack(spacing: 0) {
                    ForEach(days, id: \.day) { day in
                        VStack(alignment: .leading, spacing: 0) {
                            if day.day.day == 1 || day.day == days.first?.day {
                                monthHeading(day.day)
                            }
                            row(day)
                        }
                    }
                }
                .scrollTargetLayout()
                .padding(.vertical)
            }
            .scrollPosition(id: $scrolledDay, anchor: .center)
        }
        .frame(idealWidth: 360, maxHeight: maxHeight)
    }

    init(
        days: [Timeline.Day], today: CalendarDay, shownDay: CalendarDay,
        choose: @escaping (CalendarDay) -> Void
    ) {
        self.days = days
        self.today = today
        self.shownDay = shownDay
        self.choose = choose
        _scrolledDay = State(initialValue: shownDay)
    }

    @State private var scrolledDay: CalendarDay?
    @ScaledMetric(relativeTo: .subheadline) private var maxHeight: CGFloat = 8 * 44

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
        let bar = day.intake.bar
        let name = Text(day.day == today ? "今日" : TimelineDayText.dayOfMonth(for: day.day))
        let eatenText = Text(kilocalories ?? "記録なし")
        let weightText = Text(weight ?? "体重なし")
            .font(.footnote)
            .foregroundStyle(.secondary)
        return Button {
            choose(day.day)
        } label: {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 8) {
                    column(name, asWideAs: Text(verbatim: "30日（水）"), alignment: .leading)
                    IntakeBarView(bar: bar)
                        .frame(minWidth: 44)
                    column(eatenText, asWideAs: Text(verbatim: "9,999 kcal"), alignment: .trailing)
                    column(
                        weightText, asWideAs: Text(verbatim: "100.0 kg").font(.footnote),
                        alignment: .trailing)
                }
                .lineLimit(1)
                VStack(alignment: .leading, spacing: 4) {
                    name
                    IntakeBarView(bar: bar)
                    eatenText
                    weightText
                }
                .padding(.vertical, 8)
            }
            .font(.subheadline)
            .monospacedDigit()
            .padding(.horizontal)
            .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
            .background(day.day == shownDay ? Color(.tertiarySystemFill) : .clear)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(day.day == today ? "今日" : TimelineDayText.label(for: day.day))
        .accessibilityValue(
            [
                "食べた量 \(kilocalories ?? "記録なし")",
                bar.guideFraction.map { _ in "1日の目安を超えた" },
                "体重 \(weight ?? "記録なし")",
            ].compactMap(\.self).joined(separator: "、")
        )
        .accessibilityAddTraits(day.day == shownDay ? .isSelected : [])
        .accessibilityIdentifier("day-row-\(TimelineDayText.startedOn(for: day.day))")
    }

    // 行ごとに作る LazyVStack では列の幅が行をまたいでそろわず、棒の長さを比べられないので、いちばん長い見本の幅を取っておく
    private func column(_ text: Text, asWideAs sample: Text, alignment: Alignment) -> some View {
        ZStack(alignment: alignment) {
            sample.hidden()
            text
        }
    }
}
