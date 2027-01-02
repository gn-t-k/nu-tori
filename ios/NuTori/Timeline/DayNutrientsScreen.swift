import NuToriCore
import SwiftUI

struct DayNutrientsScreen: View {
    let day: CalendarDay
    let food: DayFood

    var body: some View {
        List {
            if let figures = food.figures {
                let breakdown = NutrientBreakdown(figures.totals)
                ForEach(breakdown.groups, id: \.title) { group in
                    Section(group.title) {
                        NutrientBreakdownRows(group: group)
                    }
                }
                let notes = [breakdown.note].compactMap(\.self) + food.notes
                if !notes.isEmpty {
                    Section {
                    } footer: {
                        Text(notes.joined(separator: "\n"))
                    }
                }
            }
        }
        .navigationTitle("\(TimelineDayText.monthDay(for: day))の栄養")
        .navigationBarTitleDisplayMode(.inline)
        .accessibilityIdentifier("day-nutrients")
    }
}

struct NutrientBreakdownRows: View {
    let group: NutrientBreakdown.Group

    var body: some View {
        ForEach(group.rows, id: \.nutrient) { row in
            LabeledContent(row.name) {
                Text(row.text)
                    .monospacedDigit()
                    .foregroundStyle(row.isUnknown ? Color(.secondaryLabel) : Color(.label))
            }
        }
    }
}
