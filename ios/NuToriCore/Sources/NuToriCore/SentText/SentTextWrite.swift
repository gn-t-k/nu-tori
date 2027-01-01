public import Foundation

public enum SentTextWrite: PendingWriteBody {
    case create(SentText)
    case resendAsConversation(sentTextId: UUID)
    case resend(sentTextId: UUID)
    case recordAsMeal(sentTextId: UUID)

    public static var kindName: RecordKindName { SentTextSyncing.kindName }

    public var stored: Stored { Stored(self) }

    public init?(stored: Stored) {
        guard let write = stored.write() else { return nil }
        self = write
    }

    public var sentTextId: UUID {
        switch self {
        case .create(let sentText): sentText.id
        case .resendAsConversation(let sentTextId), .resend(let sentTextId),
            .recordAsMeal(let sentTextId):
            sentTextId
        }
    }

    // キーを足すときは、無くても読める形にする（`docs/agents/sync.md`「置き場の約束」）
    public enum Stored: Codable {
        case create(StoredSentText)
        case resendAsConversation(sentTextId: UUID)
        case resend(sentTextId: UUID)
        case recordAsMeal(sentTextId: UUID)

        init(_ write: SentTextWrite) {
            switch write {
            case .create(let sentText): self = .create(StoredSentText(sentText))
            case .resendAsConversation(let sentTextId):
                self = .resendAsConversation(sentTextId: sentTextId)
            case .resend(let sentTextId): self = .resend(sentTextId: sentTextId)
            case .recordAsMeal(let sentTextId): self = .recordAsMeal(sentTextId: sentTextId)
            }
        }

        func write() -> SentTextWrite? {
            switch self {
            case .create(let stored): stored.sentText().map { .create($0) }
            case .resendAsConversation(let sentTextId):
                .resendAsConversation(sentTextId: sentTextId)
            case .resend(let sentTextId): .resend(sentTextId: sentTextId)
            case .recordAsMeal(let sentTextId): .recordAsMeal(sentTextId: sentTextId)
            }
        }
    }

    public struct StoredSentText: Codable {
        let id: UUID
        let body: String
        let sentAt: Date
        let timeZoneIdentifier: String

        init(_ sentText: SentText) {
            id = sentText.id
            body = sentText.body
            sentAt = sentText.sentAt
            timeZoneIdentifier = sentText.timeZone.identifier
        }

        func sentText() -> SentText? {
            TimeZone(identifier: timeZoneIdentifier).map {
                SentText(id: id, body: body, sentAt: sentAt, timeZone: $0)
            }
        }
    }
}

public typealias PendingSentTextWrite = Pending<SentTextWrite>
