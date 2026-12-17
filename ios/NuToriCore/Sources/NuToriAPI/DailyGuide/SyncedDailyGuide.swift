public import Foundation

public struct SyncedDailyGuide: Sendable, Equatable {
    public let id: UUID
    public let goalId: UUID
    public let expenditureEstimateId: UUID
    public let effectiveOn: String
    public let energyKilocalories: Int
    public let proteinGrams: Int
    public let fatGrams: Int
    public let carbohydrateGrams: Int
    public let limitHits: [LimitHit]

    public init(
        id: UUID,
        goalId: UUID,
        expenditureEstimateId: UUID,
        effectiveOn: String,
        energyKilocalories: Int,
        proteinGrams: Int,
        fatGrams: Int,
        carbohydrateGrams: Int,
        limitHits: [LimitHit]
    ) {
        self.id = id
        self.goalId = goalId
        self.expenditureEstimateId = expenditureEstimateId
        self.effectiveOn = effectiveOn
        self.energyKilocalories = energyKilocalories
        self.proteinGrams = proteinGrams
        self.fatGrams = fatGrams
        self.carbohydrateGrams = carbohydrateGrams
        self.limitHits = limitHits
    }

    public enum LimitHit: String, Sendable, Equatable {
        case weeklyChange = "weekly_change"
        case requiredPace = "required_pace"
        case minimumEnergy = "minimum_energy"
    }
}
