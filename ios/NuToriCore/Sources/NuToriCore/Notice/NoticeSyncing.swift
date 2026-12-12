public import Foundation
public import NuToriAPI

public struct NoticeSyncing: CacheApplying, RecordKindWrites {
    public static let kindName = RecordKindName.notice

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { self }

    public struct Current: Sendable, Equatable {
        public let notices: [Notice]
        public let removedNoticeIds: [UUID]
    }

    public init() {}

    public func syncWrite(for entry: PendingEntry) throws -> SyncWrite {
        let pending = try PendingNoticeWrite(entry: entry)
        switch pending.write {
        case .create(let notice):
            return .createNotice(writeId: pending.writeId, notice: NewNotice(notice))
        case .respond(let noticeId, let response):
            return .respondNotice(
                writeId: pending.writeId, noticeId: noticeId,
                response: SyncedNotice.Response(response))
        }
    }

    public func undeliveredRecords(of entry: PendingEntry) -> [UndeliveredRecords.Record] {
        []
    }

    public func rejection(
        of entry: PendingEntry,
        reason: SyncWriteResult.RejectionReason,
        current: SyncWriteResult.Current?,
        shown: ShownRecords
    ) throws -> KindRejection {
        let pending = try PendingNoticeWrite(entry: entry)
        guard case .absent = current else { return KindRejection.none }
        return KindRejection(
            rejectedWrite: nil,
            removingChanges: [.noticeRemoval(noticeId: pending.write.noticeId)]
        )
    }

    public func issuing(_ notice: Notice, enqueuing write: PendingNoticeWrite) throws
        -> SyncBoxResult
    {
        SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: [.notice(SyncedNotice(notice))]
        )
    }

    public func responding(
        to notice: Notice, with response: Notice.Response, enqueuing write: PendingNoticeWrite
    ) throws -> SyncBoxResult {
        SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: [.notice(SyncedNotice(notice.responded(response)))]
        )
    }

    public func apply(_ changes: [SyncChange], to cache: any KeyedRecordCache<Notice, UUID>)
        throws
    {
        let current = current(from: changes)
        for record in current.notices {
            try cache.upsert(record)
        }
        for recordId in current.removedNoticeIds {
            try cache.remove(id: recordId)
        }
    }

    public func erase(_ cache: any KeyedRecordCache<Notice, UUID>) throws {
        try cache.removeAll()
    }

    public func current(from changes: [SyncChange]) -> Current {
        var notices: [Notice] = []
        var removedNoticeIds: [UUID] = []
        for change in changes {
            if case .notice(let synced) = change, let notice = Notice(synced) {
                notices.append(notice)
            } else if case .noticeRemoval(let noticeId) = change {
                removedNoticeIds.append(noticeId)
            }
        }
        return Current(notices: notices, removedNoticeIds: removedNoticeIds)
    }
}

extension Notice {
    init?(_ notice: SyncedNotice) {
        guard let kind = Kind(notice.noticeType) else { return nil }
        self.init(
            id: notice.id,
            kind: kind,
            issuedAt: notice.issuedAt,
            timeZone: notice.timeZone,
            response: notice.response.map {
                Response(respondedAt: $0.respondedAt, timeZone: $0.timeZone)
            }
        )
    }
}

extension Notice.Kind {
    init?(_ noticeType: SyncedNotice.NoticeType) {
        switch noticeType {
        case .missedWeightRecord(let targetOn):
            guard let targetDay = CalendarDay(yearMonthDay: targetOn) else { return nil }
            self = .missedWeightRecord(targetDay: targetDay)
        case .goalSetup:
            self = .goalSetup
        }
    }
}

extension SyncedNotice.NoticeType {
    init(_ kind: Notice.Kind) {
        switch kind {
        case .missedWeightRecord(let targetDay):
            self = .missedWeightRecord(targetOn: targetDay.yearMonthDay)
        case .goalSetup:
            self = .goalSetup
        }
    }
}

extension SyncedNotice {
    public init(_ notice: Notice) {
        self.init(
            id: notice.id,
            noticeType: NoticeType(notice.kind),
            issuedAt: notice.issuedAt,
            timeZone: notice.timeZone,
            response: notice.response.map(Response.init)
        )
    }
}

extension SyncedNotice.Response {
    init(_ response: Notice.Response) {
        self.init(respondedAt: response.respondedAt, timeZone: response.timeZone)
    }
}

extension NewNotice {
    init(_ notice: Notice) {
        self.init(
            id: notice.id,
            noticeType: SyncedNotice.NoticeType(notice.kind),
            issuedAt: notice.issuedAt,
            timeZone: notice.timeZone
        )
    }
}
