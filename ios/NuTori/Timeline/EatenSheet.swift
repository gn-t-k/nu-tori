import NuToriCore
import SwiftUI

struct EatenSheet: View {
    let timeline: Timeline
    let today: CalendarDay
    let pastMonths: [PastMonth]
    let intake: DayIntake?
    let twoWeekSummary: TwoWeekSummary?
    let daySummary: (CalendarDay) -> DaySummaryScreen

    enum Route: Hashable {
        case day(CalendarDay)
        case dayNutrients(CalendarDay)
        case micronutrients
    }

    var body: some View {
        NavigationStack {
            List {
                if let intake {
                    todaySection(intake)
                }
                if let twoWeekSummary {
                    TwoWeekSummarySection(summary: twoWeekSummary)
                }
                ForEach(pastMonths, id: \.firstDay) { month in
                    Section("\(month.firstDay.month)月") {
                        ForEach(month.days, id: \.day) { day in
                            NavigationLink(value: Route.day(day.day)) {
                                DayRow(day: day)
                            }
                            .accessibilityIdentifier(
                                "day-row-\(TimelineDayText.startedOn(for: day.day))")
                        }
                    }
                }
            }
            .navigationTitle("食べた量")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { doneButton }
            .accessibilityIdentifier("eaten-sheet")
            .navigationDestination(for: Route.self) { route in
                destination(route)
                    .toolbar { doneButton }
            }
        }
        .presentationDragIndicator(.visible)
    }

    @Environment(\.dismiss) private var dismiss

    private var doneButton: some ToolbarContent {
        ToolbarItem(placement: .confirmationAction) {
            Button("完了") {
                dismiss()
            }
        }
    }

    @ViewBuilder private func destination(_ route: Route) -> some View {
        switch route {
        case .day(let day):
            daySummary(day)
        case .dayNutrients(let day):
            DayNutrientsScreen(
                day: day, food: timeline.days.first { $0.day == day }?.food ?? .noMeals)
        case .micronutrients:
            if case .average(let average) = twoWeekSummary {
                TwoWeekNutrientsScreen(nutrients: average.micronutrients)
            }
        }
    }

    private func todaySection(_ intake: DayIntake) -> some View {
        Section(intake.addition == nil ? "今日" : "今日（載せた料理を足すと）") {
            NavigationLink(value: Route.day(today)) {
                TodayFigures(intake: intake)
            }
            .accessibilityIdentifier("eaten-today")
        }
    }
}

private struct TodayFigures: View {
    let intake: DayIntake

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text((intake.addition?.remainder ?? intake.remainder).text)
                .font(.title3.weight(.semibold))
                .monospacedDigit()
            ForEach(PFC.allCases, id: \.self) { pfc in
                switch intake.breakdown {
                case .againstGuide(_, let macros):
                    let macro = pfc.macro(in: macros)
                    FigureRow(pfc, value: (macro.remainderAfterAdding ?? macro.remainder).text) {
                        IntakeBarView(macro, of: pfc)
                    }
                case .amounts(let eaten, let afterAdding):
                    FigureRow(
                        pfc,
                        value: NutritionText.amount(
                            (afterAdding ?? eaten)[pfc.nutrient], of: pfc.nutrient)
                    ) {}
                }
            }
            .font(.subheadline)
            if case .againstGuide(_, let macros) = intake.breakdown, macros.unknownKilocalories > 0
            {
                Text(
                    "ほかに、たんぱく質・脂質・炭水化物の分からない分が \(NutritionText.amount(.exactly(macros.unknownKilocalories), of: .energyKcal)) あります。"
                )
                .font(.footnote)
                .foregroundStyle(.secondary)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

private struct TwoWeekSummarySection: View {
    let summary: TwoWeekSummary

    var body: some View {
        switch summary {
        case .collecting(let dayCount):
            Section("2週間のまとめ") {
                Text(
                    "食事を全部書けた日が\(TwoWeekSummary.minimumDayCount)日たまると、ここに平均が出ます。今は\(dayCount)日です。"
                )
                .font(.subheadline)
                .foregroundStyle(.secondary)
                .accessibilityIdentifier("two-week-collecting")
            }
        case .average(let average):
            Section {
                energyRow(average)
                ForEach(PFC.allCases, id: \.self) { pfc in
                    let macro = pfc.macro(in: average)
                    FigureRow(pfc, value: macro.text) {
                        if let filledFraction = macro.filledFraction {
                            GuideBar(filledFraction: filledFraction, color: pfc.color)
                        }
                    }
                }
                AverageNutrientRow(row: average.fiber)
                NavigationLink("ミネラル・ビタミン", value: EatenSheet.Route.micronutrients)
                    .accessibilityIdentifier("two-week-micronutrients")
            } header: {
                Text("2週間のまとめ")
            } footer: {
                Text("昨日までの14日のうち、食事を全部書けた\(average.dayCount)日の平均です。")
                    .accessibilityIdentifier("two-week-day-count")
            }
        }
    }

    private func energyRow(_ average: TwoWeekAverage) -> some View {
        FigureRow(name: Text("カロリー"), value: average.kilocalories) {
            if let comparison = average.comparison {
                Text(comparison)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .monospacedDigit()
            }
        }
        .accessibilityIdentifier("two-week-energy")
    }
}
