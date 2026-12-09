public import Foundation
public import NuToriAPI

public struct RejectedWrite: Sendable, Equatable {
    public let writeId: UUID
    public let reason: SyncWriteResult.RejectionReason
    public let record: Record

    public init(writeId: UUID, reason: SyncWriteResult.RejectionReason, record: Record) {
        self.writeId = writeId
        self.reason = reason
        self.record = record
    }

    public enum Record: Sendable, Equatable {
        case weightRecord(WeightRecord, serverHasValue: Bool)
        case meal(Meal)
        case mealEdit(RejectedMealLine)
        case sentText(RejectedSentTextLine)
    }
}
