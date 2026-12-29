public import Foundation

public struct SyncedMissingMealQuestion: Sendable, Equatable {
    public let id: UUID
    public let slot: SyncedMealSlot
    public let askedOn: String
    public let missingDayCount: Int
    public let answer: Answer?

    public init(
        id: UUID, slot: SyncedMealSlot, askedOn: String, missingDayCount: Int, answer: Answer?
    ) {
        self.id = id
        self.slot = slot
        self.askedOn = askedOn
        self.missingDayCount = missingDayCount
        self.answer = answer
    }

    public enum Answer: String, Sendable, Equatable {
        case skipped
        case forgotten
    }
}
