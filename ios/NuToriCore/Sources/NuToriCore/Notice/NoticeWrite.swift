public import Foundation

public enum NoticeWrite: PendingWriteBody {
    case create(Notice)
    case respond(noticeId: UUID, response: Notice.Response)

    public var noticeId: UUID {
        switch self {
        case .create(let notice): notice.id
        case .respond(let noticeId, _): noticeId
        }
    }

    public static var kindName: RecordKindName { NoticeSyncing.kindName }

    public var stored: Stored { Stored(self) }

    public init?(stored: Stored) {
        guard let write = stored.write() else { return nil }
        self = write
    }

    /// キーを足すときは、無くても読める形にする（`docs/agents/sync.md`「置き場の約束」）
    public enum Stored: Codable {
        case create(StoredNotice)
        case respond(noticeId: UUID, response: StoredResponse)

        init(_ write: NoticeWrite) {
            switch write {
            case .create(let notice):
                self = .create(StoredNotice(notice))
            case .respond(let noticeId, let response):
                self = .respond(noticeId: noticeId, response: StoredResponse(response))
            }
        }

        func write() -> NoticeWrite? {
            switch self {
            case .create(let stored):
                stored.notice().map { .create($0) }
            case .respond(let noticeId, let stored):
                stored.response().map { .respond(noticeId: noticeId, response: $0) }
            }
        }
    }

    public struct StoredNotice: Codable {
        let id: UUID
        let kind: String
        let issuedAt: Date
        let timeZoneIdentifier: String
        let targetDay: String?

        init(_ notice: Notice) {
            id = notice.id
            kind = notice.kind.storedName
            issuedAt = notice.issuedAt
            timeZoneIdentifier = notice.timeZone.identifier
            targetDay = notice.targetDay?.yearMonthDay
        }

        func notice() -> Notice? {
            guard
                let kind = Notice.Kind(
                    storedName: kind, targetDay: targetDay.flatMap(CalendarDay.init(yearMonthDay:))),
                let timeZone = TimeZone(identifier: timeZoneIdentifier)
            else {
                return nil
            }
            return Notice(
                id: id, kind: kind, issuedAt: issuedAt, timeZone: timeZone, response: nil)
        }
    }

    public struct StoredResponse: Codable {
        let respondedAt: Date
        let timeZoneIdentifier: String

        init(_ response: Notice.Response) {
            respondedAt = response.respondedAt
            timeZoneIdentifier = response.timeZone.identifier
        }

        func response() -> Notice.Response? {
            TimeZone(identifier: timeZoneIdentifier).map {
                Notice.Response(respondedAt: respondedAt, timeZone: $0)
            }
        }
    }
}

public typealias PendingNoticeWrite = Pending<NoticeWrite>
