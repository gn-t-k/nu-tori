#if DEBUG
    import Foundation
    import NuToriCore

    extension ExpenditureEstimate {
        static let sampleFirst = ExpenditureEstimate(
            id: UUID(uuidString: "6F1C2A40-0000-4000-8000-0000000000E1")!,
            effectiveDay: Goal.sampleWeeklyReviewed.startedDay, expenditureKilocalories: 2190,
            estimatedAt: Goal.sampleWeeklyReviewed.decidedAt, initialSource: .backCalculated)

        static let sampleReviewed = ExpenditureEstimate(
            id: UUID(uuidString: "6F1C2A40-0000-4000-8000-0000000000E2")!,
            effectiveDay: WeeklyReview.sampleMonday, expenditureKilocalories: 2140,
            estimatedAt: WeeklyReview.sampleReviewedAt, initialSource: nil)
    }
#endif
