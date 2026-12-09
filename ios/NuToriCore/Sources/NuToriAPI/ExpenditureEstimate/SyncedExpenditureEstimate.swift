public import Foundation

public struct SyncedExpenditureEstimate: Sendable, Equatable {
    public let id: UUID
    public let effectiveOn: String
    public let expenditureKilocalories: Int
    public let estimatedAt: Date
    public let initialSource: InitialSource?

    public init(
        id: UUID,
        effectiveOn: String,
        expenditureKilocalories: Int,
        estimatedAt: Date,
        initialSource: InitialSource?
    ) {
        self.id = id
        self.effectiveOn = effectiveOn
        self.expenditureKilocalories = expenditureKilocalories
        self.estimatedAt = estimatedAt
        self.initialSource = initialSource
    }

    public enum InitialSource: String, Sendable, Equatable {
        case backCalculated = "back_calculated"
        case formula
    }
}
