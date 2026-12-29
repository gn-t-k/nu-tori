#if DEBUG
    import Foundation
    import NuToriCore

    extension MissingMealQuestion {
        static let samples: [MissingMealQuestion] = [
            sample(.lunch, answer: nil),
            sample(.breakfast, answer: .skipped),
            sample(.dinner, answer: .forgotten),
        ]

        static func sample(
            _ slot: MealSlot, askedDay: CalendarDay = .sampleToday, answer: Answer?
        ) -> MissingMealQuestion {
            MissingMealQuestion(
                id: UUID(), slot: slot, askedDay: askedDay, missingDayCount: 8, answer: answer)
        }
    }
#endif
