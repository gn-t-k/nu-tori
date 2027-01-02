public import Foundation
public import NuToriAPI

public struct DailyGuide: Hashable, Sendable {
    public let id: UUID
    public let goalId: UUID
    public let expenditureEstimateId: UUID
    public let effectiveDay: CalendarDay
    public let energyKilocalories: Int
    public let proteinGrams: Int
    public let fatGrams: Int
    public let carbohydrateGrams: Int
    public let limitHits: [LimitHit]

    public var amounts: DailyGuidePlan {
        DailyGuidePlan(
            energyKilocalories: energyKilocalories, proteinGrams: proteinGrams, fatGrams: fatGrams,
            carbohydrateGrams: carbohydrateGrams)
    }

    public static let minimumEnergyKilocalories = DailyGuideBand.minimumEnergyKilocalories
    // 見直しで前の週の1日の目安から変える量の上限（±）。上限に当たった週の文に出す。正本はサーバーの `maximumWeeklyChangeKcal`
    static let weeklyChangeLimitKilocalories = 150

    static func requiredPaceLimitPercent(_ direction: Goal.Direction) -> Double {
        let rate =
            switch direction {
            case .lose: loseRequiredPaceLimitRate
            case .gain: gainRequiredPaceLimitRate
            case .maintain: maintainRequiredPaceLimitRate
            }
        return rate * 100
    }

    // 正本はサーバーの `weeklyPaceRates.lose.hard`
    private static let loseRequiredPaceLimitRate = 0.0075
    // 正本はサーバーの `weeklyPaceRates.gain.hard`
    private static let gainRequiredPaceLimitRate = 0.005
    // 正本はサーバーの `maintenanceWeeklyRate`
    private static let maintainRequiredPaceLimitRate = 0.0015

    public init(
        id: UUID,
        goalId: UUID,
        expenditureEstimateId: UUID,
        effectiveDay: CalendarDay,
        energyKilocalories: Int,
        proteinGrams: Int,
        fatGrams: Int,
        carbohydrateGrams: Int,
        limitHits: [LimitHit]
    ) {
        self.id = id
        self.goalId = goalId
        self.expenditureEstimateId = expenditureEstimateId
        self.effectiveDay = effectiveDay
        self.energyKilocalories = energyKilocalories
        self.proteinGrams = proteinGrams
        self.fatGrams = fatGrams
        self.carbohydrateGrams = carbohydrateGrams
        self.limitHits = limitHits
    }

    public enum LimitHit: Hashable, Sendable {
        case weeklyChange
        case requiredPace
        case minimumEnergy
    }
}
