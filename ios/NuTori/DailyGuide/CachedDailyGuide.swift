import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedDailyGuide {
    @Attribute(.unique) var guideId: UUID
    var goalId: UUID
    var expenditureEstimateId: UUID
    var effectiveDay: String
    var energyKilocalories: Int
    var proteinGrams: Int
    var fatGrams: Int
    var carbohydrateGrams: Int
    var limitHits: [String]

    init(_ guide: DailyGuide) {
        guideId = guide.id
        goalId = UUID()
        expenditureEstimateId = UUID()
        effectiveDay = ""
        energyKilocalories = 0
        proteinGrams = 0
        fatGrams = 0
        carbohydrateGrams = 0
        limitHits = []
        apply(guide)
    }

    func apply(_ guide: DailyGuide) {
        goalId = guide.goalId
        expenditureEstimateId = guide.expenditureEstimateId
        effectiveDay = guide.effectiveDay.yearMonthDay
        energyKilocalories = guide.energyKilocalories
        proteinGrams = guide.proteinGrams
        fatGrams = guide.fatGrams
        carbohydrateGrams = guide.carbohydrateGrams
        limitHits = guide.limitHits.map(Self.stored)
    }

    func dailyGuide() -> DailyGuide? {
        guard let effectiveDay = CalendarDay(yearMonthDay: effectiveDay) else { return nil }
        return DailyGuide(
            id: guideId, goalId: goalId, expenditureEstimateId: expenditureEstimateId,
            effectiveDay: effectiveDay, energyKilocalories: energyKilocalories,
            proteinGrams: proteinGrams, fatGrams: fatGrams, carbohydrateGrams: carbohydrateGrams,
            limitHits: limitHits.compactMap(Self.limitHit))
    }

    private static func limitHit(_ stored: String) -> DailyGuide.LimitHit? {
        switch stored {
        case "weekly_change": .weeklyChange
        case "required_pace": .requiredPace
        case "minimum_energy": .minimumEnergy
        // swiftlint:disable:next no_default_in_switch - 置き場の文字列は、知らない値を読めないとみなす
        default: nil
        }
    }

    private static func stored(_ limitHit: DailyGuide.LimitHit) -> String {
        switch limitHit {
        case .weeklyChange: "weekly_change"
        case .requiredPace: "required_pace"
        case .minimumEnergy: "minimum_energy"
        }
    }
}
