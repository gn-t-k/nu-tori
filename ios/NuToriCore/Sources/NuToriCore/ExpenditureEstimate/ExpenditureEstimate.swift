public import Foundation

public struct ExpenditureEstimate: Hashable, Sendable {
    public let id: UUID
    public let effectiveDay: CalendarDay
    public let expenditureKilocalories: Int
    public let estimatedAt: Date
    public let initialSource: InitialSource?

    public init(
        id: UUID,
        effectiveDay: CalendarDay,
        expenditureKilocalories: Int,
        estimatedAt: Date,
        initialSource: InitialSource?
    ) {
        self.id = id
        self.effectiveDay = effectiveDay
        self.expenditureKilocalories = expenditureKilocalories
        self.estimatedAt = estimatedAt
        self.initialSource = initialSource
    }

    public enum InitialSource: Hashable, Sendable {
        case backCalculated
        case formula
    }
}
