import NuToriAPI
import NuToriCore
import SwiftUI

struct WeeklyReviewScreen: View {
    let entry: ClientUsageEvent.WeeklyReviewEntry
    let recap: (CalendarDay) -> WeekRecap?
    let capture: (ClientUsageEvent) async -> Void
    let openWeightScreen: (CalendarDay) -> Void
    let returnToTimeline: (CalendarDay) -> Void

    init(
        monday: CalendarDay, entry: ClientUsageEvent.WeeklyReviewEntry,
        recap: @escaping (CalendarDay) -> WeekRecap?,
        capture: @escaping (ClientUsageEvent) async -> Void,
        openWeightScreen: @escaping (CalendarDay) -> Void,
        returnToTimeline: @escaping (CalendarDay) -> Void
    ) {
        self.entry = entry
        self.recap = recap
        self.capture = capture
        self.openWeightScreen = openWeightScreen
        self.returnToTimeline = returnToTimeline
        _monday = State(initialValue: monday)
    }

    var body: some View {
        Group {
            if let shown = recap(monday) {
                content(shown)
                    .task(id: monday) {
                        await capture(.weeklyReviewOpened(entry: entry, weeksAgo: shown.weeksAgo))
                    }
            } else {
                Color(.systemGroupedBackground)
                    .onAppear { dismiss() }
            }
        }
        .navigationTitle("週の振り返り")
        .navigationBarTitleDisplayMode(.inline)
        .accessibilityIdentifier("weekly-review")
    }

    @State private var monday: CalendarDay
    @Environment(\.dismiss) private var dismiss

    private func content(_ shown: WeekRecap) -> some View {
        List {
            Section {
                weekNavigation(shown)
                if let topLine = shown.topLine {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(topLine.headline)
                            .font(.headline)
                        switch topLine.detail {
                        case .sentence(let sentence):
                            Text(sentence)
                                .font(.subheadline)
                                .foregroundStyle(.secondary)
                        case .paceRows:
                            EmptyView()
                        }
                    }
                    .monospacedDigit()
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityElement(children: .combine)
                    .accessibilityIdentifier("weekly-review-top-line")
                    switch topLine.detail {
                    case .sentence:
                        EmptyView()
                    case .paceRows(let rows):
                        ForEach(rows, id: \.label) { row in
                            LabeledContent(row.label, value: row.value)
                                .monospacedDigit()
                        }
                    }
                }
            }
            Section("体重") {
                WeekRecapWeightChart(recap: shown)
                if let trendText = shown.weight.trendText {
                    Text(trendText)
                        .monospacedDigit()
                }
                weightRecordRow(shown.weightScreenDay)
            }
            foodSection(shown)
            nutrientSection(shown)
            daysSection(shown)
            if let next = shown.nextWeekGuide {
                Section("次の週の1日の目安") {
                    VStack(alignment: .leading, spacing: 8) {
                        ViewThatFits(in: .horizontal) {
                            HStack(alignment: .firstTextBaseline) {
                                nextWeekEnergy(next)
                                Spacer(minLength: 8)
                                nextWeekChange(next)
                            }
                            VStack(alignment: .leading, spacing: 2) {
                                nextWeekEnergy(next)
                                nextWeekChange(next)
                            }
                        }
                        .monospacedDigit()
                        Text(next.sentence)
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                            .monospacedDigit()
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .accessibilityElement(children: .combine)
                    .accessibilityIdentifier("weekly-review-next-week-guide")
                }
            }
        }
    }

    private func weightRecordRow(_ day: CalendarDay) -> some View {
        Button {
            openWeightScreen(day)
        } label: {
            WeightRecordLinkLabel()
        }
        .accessibilityIdentifier("weekly-review-weight-record-link")
    }

    private func nextWeekEnergy(_ next: WeekRecap.NextWeekGuide) -> some View {
        Text(NutritionText.kilocalories(next.energyKilocalories))
            .font(.title2)
    }

    private func nextWeekChange(_ next: WeekRecap.NextWeekGuide) -> some View {
        Text(next.changeText)
            .foregroundStyle(.secondary)
    }

    private func weekNavigation(_ shown: WeekRecap) -> some View {
        HStack {
            Button {
                guard let previous = shown.previousMonday else { return }
                withAnimation { monday = previous }
            } label: {
                Image(systemName: "chevron.left")
                    .frame(minWidth: 44, minHeight: 44)
                    .contentShape(Rectangle())
            }
            .accessibilityLabel("前の週")
            .disabled(shown.previousMonday == nil)
            .accessibilityIdentifier("weekly-review-previous-week")
            Spacer(minLength: 0)
            VStack(spacing: 2) {
                Text(shown.title)
                    .font(.headline)
                    .monospacedDigit()
                    .accessibilityIdentifier("weekly-review-title")
                Text(shown.weekLabel)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
            .multilineTextAlignment(.center)
            .fixedSize(horizontal: false, vertical: true)
            .accessibilityElement(children: .combine)
            Spacer(minLength: 0)
            Button {
                guard let next = shown.nextMonday else { return }
                withAnimation { monday = next }
            } label: {
                Image(systemName: "chevron.right")
                    .frame(minWidth: 44, minHeight: 44)
                    .contentShape(Rectangle())
            }
            .accessibilityLabel("次の週")
            .disabled(shown.nextMonday == nil)
            .accessibilityIdentifier("weekly-review-next-week")
        }
        .buttonStyle(.borderless)
    }

    private func foodSection(_ shown: WeekRecap) -> some View {
        Section("食べた量") {
            WeekRecapFoodChart(recap: shown)
            LabeledContent(shown.averageFood?.label ?? "平均") {
                Text(
                    shown.averageFood.map { NutritionText.kilocalories($0.energyKilocalories) }
                        ?? "—")
            }
            .monospacedDigit()
            if let guide = shown.foodGuide {
                LabeledContent(guide.label) {
                    Text(NutritionText.kilocalories(guide.amounts.energyKilocalories))
                }
                .monospacedDigit()
            }
        }
    }

    private func nutrientSection(_ shown: WeekRecap) -> some View {
        Section {
            Grid(alignment: .trailing, horizontalSpacing: 16, verticalSpacing: 8) {
                GridRow {
                    Color.clear
                        .gridCellUnsizedAxes([.horizontal, .vertical])
                    Text(shown.averageFood?.label ?? "平均")
                    if shown.foodGuide != nil {
                        Text("目安")
                    }
                }
                .font(.footnote)
                .foregroundStyle(.secondary)
                ForEach(PFC.allCases, id: \.self) { pfc in
                    Divider()
                    GridRow {
                        HStack(spacing: 6) {
                            pfc.key
                            Text("\(pfc.letter) \(pfc.name)")
                        }
                        .gridColumnAlignment(.leading)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        Text(shown.averageFood.map { "\(grams(pfc, in: $0)) g" } ?? "—")
                        if let guide = shown.foodGuide {
                            Text("\(pfc.grams(in: guide.amounts)) g")
                        }
                    }
                    .accessibilityElement(children: .combine)
                }
            }
            .monospacedDigit()
            .accessibilityIdentifier("weekly-review-nutrients")
        }
    }

    private func grams(_ pfc: PFC, in average: WeekRecap.AverageFood) -> Int {
        switch pfc {
        case .protein: average.proteinGrams
        case .fat: average.fatGrams
        case .carbohydrate: average.carbohydrateGrams
        }
    }

    private func daysSection(_ shown: WeekRecap) -> some View {
        Section {
            ForEach(shown.days, id: \.day) { day in
                Button {
                    returnToTimeline(day.day)
                } label: {
                    HStack(spacing: 12) {
                        ViewThatFits(in: .horizontal) {
                            HStack(spacing: 12) {
                                Text(TimelineDayText.label(for: day.day))
                                    .foregroundStyle(Color.primary)
                                Spacer(minLength: 0)
                                dayValues(day)
                            }
                            VStack(alignment: .leading, spacing: 2) {
                                Text(TimelineDayText.label(for: day.day))
                                    .foregroundStyle(Color.primary)
                                dayValues(day)
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                        }
                        Image(systemName: "chevron.right")
                            .font(.footnote.weight(.semibold))
                            .foregroundStyle(Color(.tertiaryLabel))
                    }
                    .monospacedDigit()
                    .contentShape(Rectangle())
                }
                .accessibilityIdentifier(
                    "weekly-review-day-\(TimelineDayText.startedOn(for: day.day))")
            }
        }
    }

    // 「1,890 kcal 73.4 kg」。横に収まらなければ縦に並べる。ボタンの中の階層の色は押せる色に染まるので、文字の色をじかに指す
    private func dayValues(_ day: WeekRecap.Day) -> some View {
        let food = Text(Self.foodText(day.food))
        let weight = Text(day.weightKilograms.map(WeightAmountText.kilograms) ?? "—")
        return ViewThatFits(in: .horizontal) {
            HStack(spacing: 12) {
                food
                weight
            }
            VStack(alignment: .leading, spacing: 2) {
                food
                weight
            }
        }
        .foregroundStyle(Color(.secondaryLabel))
    }

    private static func foodText(_ food: DayFood) -> String {
        switch food {
        case .noMeals: "記録なし"
        case .allPending, .unavailable: "—"
        case .figures(let figures):
            NutritionText.amount(figures.totals[.energyKcal], of: .energyKcal)
        }
    }
}
