public import Foundation
public import NuToriAPI

public struct SentTextStatusSyncing: CacheApplying {
    public static let kindName = RecordKindName.sentTextStatus

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { nil }

    public struct Status: Sendable, Hashable {
        public let sentTextId: UUID
        public let status: SentTextStatus

        public init(sentTextId: UUID, status: SentTextStatus) {
            self.sentTextId = sentTextId
            self.status = status
        }
    }

    public init() {}

    public func apply(_ changes: [SyncChange], to cache: any KeyedRecordCache<Status, UUID>) throws
    {
        for status in current(from: changes) {
            try cache.upsert(status)
        }
    }

    public func erase(_ cache: any KeyedRecordCache<Status, UUID>) throws {
        try cache.removeAll()
    }

    public func current(from changes: [SyncChange]) -> [Status] {
        changes.compactMap { change in
            guard case .sentTextStatus(let synced) = change else { return nil }
            return Status(sentTextId: synced.sentTextId, status: SentTextStatus(synced))
        }
    }
}

extension SentTextStatus {
    init(_ status: SyncedSentTextStatus) {
        self.init(classification: Classification(status.classification), reply: Reply(status.reply))
    }
}

extension SentTextStatus.Classification {
    init(_ classification: SyncedSentTextStatus.Classification) {
        self =
            switch classification {
            case .pending: .pending
            case .meal: .meal
            case .conversation: .conversation
            }
    }
}

extension SentTextStatus.Reply {
    init(_ reply: SyncedSentTextStatus.Reply) {
        self =
            switch reply {
            case .notRequested: .notRequested
            case .awaiting: .awaiting
            case .replied: .replied
            case .halted(.dailyLimit): .halted(.dailyLimit)
            case .halted(.subscriptionExpired): .halted(.subscriptionExpired)
            case .failed(.retriesExhausted): .failed(.retriesExhausted)
            case .failed(.badRequest): .failed(.badRequest)
            }
    }
}

extension SyncedSentTextStatus.Classification {
    init(_ classification: SentTextStatus.Classification) {
        self =
            switch classification {
            case .pending: .pending
            case .meal: .meal
            case .conversation: .conversation
            }
    }
}

extension SyncedSentTextStatus.Reply {
    init(_ reply: SentTextStatus.Reply) {
        self =
            switch reply {
            case .notRequested: .notRequested
            case .awaiting: .awaiting
            case .replied: .replied
            case .halted(.dailyLimit): .halted(.dailyLimit)
            case .halted(.subscriptionExpired): .halted(.subscriptionExpired)
            case .failed(.retriesExhausted): .failed(.retriesExhausted)
            case .failed(.badRequest): .failed(.badRequest)
            }
    }
}

extension SentTextStatusSyncing.Status: ParentKeyedStatus {
    public var parentId: UUID { sentTextId }
}
