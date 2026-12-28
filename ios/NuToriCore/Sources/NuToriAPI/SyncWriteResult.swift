public import Foundation

public struct SyncWriteResult: Sendable, Equatable {
    public let writeId: UUID
    public let outcome: Outcome
    public let current: Current?

    public init(writeId: UUID, outcome: Outcome, current: Current?) {
        self.writeId = writeId
        self.outcome = outcome
        self.current = current
    }

    public enum Current: Sendable, Equatable {
        case value(SyncChange)
        case deleted(SyncChange)
        case absent
    }

    public enum Outcome: Sendable, Equatable {
        case applied
        case ignoredDuplicate
        case ignoredTombstone
        case keptCorrected
        case rejected(RejectionReason)
        case unknown(result: String)
    }

    public enum RejectionReason: Sendable, Equatable {
        case outOfRange
        case invalidTimeZone
        case versionTooLow
        case recordNotFound
        case recordBeforeStartedOn
        case invalidEntryMethod
        case duplicatePhotoIds
        case photoAlreadyUsed
        case sentTextAlreadyUsed
        case invalidNoticeType
        case invalidTargetOn
        case ingredientsReplaced
        case lastIngredient
        case awaitingEstimation
        case notClassifiedAsMeal
        case replyNotFailed
        case sourceChanged
        case retriedTooOften
        case unknown(reason: String)
    }
}
