import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedSentTextStatus {
    @Attribute(.unique) var sentTextId: UUID
    var classification: String
    var replyStatus: String
    var replyFailureReason: String?
    var replyHaltReason: String?

    init(_ record: SentTextStatusSyncing.Status) {
        sentTextId = record.sentTextId
        classification = ""
        replyStatus = ""
        apply(record)
    }

    func apply(_ record: SentTextStatusSyncing.Status) {
        let stored = record.status.storedValue
        classification = stored.classification
        replyStatus = stored.replyStatus
        replyFailureReason = stored.replyFailureReason
        replyHaltReason = stored.replyHaltReason
    }

    func sentTextStatus() -> SentTextStatus? {
        SentTextStatus(
            storedClassification: classification, replyStatus: replyStatus,
            replyFailureReason: replyFailureReason, replyHaltReason: replyHaltReason)
    }
}
