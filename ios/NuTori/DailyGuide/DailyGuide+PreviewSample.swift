#if DEBUG
    import Foundation
    import NuToriCore

    extension DailyGuide {
        static func sample(for goal: Goal) -> DailyGuide {
            DailyGuide(
                id: UUID(uuidString: "6F1C2A40-0000-4000-8000-0000000000D1")!, goalId: goal.id,
                expenditureEstimateId: UUID(uuidString: "6F1C2A40-0000-4000-8000-0000000000E1")!,
                effectiveDay: goal.startedDay, energyKilocalories: 1850, proteinGrams: 130,
                fatGrams: 50, carbohydrateGrams: 220, limitHits: [])
        }

        static let sampleFirst = DailyGuide(
            id: UUID(uuidString: "6F1C2A40-0000-4000-8000-0000000000D1")!,
            goalId: Goal.sampleWeeklyReviewed.id,
            expenditureEstimateId: ExpenditureEstimate.sampleFirst.id,
            effectiveDay: Goal.sampleWeeklyReviewed.startedDay, energyKilocalories: 1880,
            proteinGrams: 130, fatGrams: 52, carbohydrateGrams: 222, limitHits: [])

        static let sampleReviewed = DailyGuide(
            id: UUID(uuidString: "6F1C2A40-0000-4000-8000-0000000000D2")!,
            goalId: Goal.sampleWeeklyReviewed.id,
            expenditureEstimateId: ExpenditureEstimate.sampleReviewed.id,
            effectiveDay: WeeklyReview.sampleMonday, energyKilocalories: 1850, proteinGrams: 130,
            fatGrams: 50, carbohydrateGrams: 220, limitHits: [])
    }
#endif
