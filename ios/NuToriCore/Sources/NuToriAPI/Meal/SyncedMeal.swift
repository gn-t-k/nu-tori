public import Foundation

public struct SyncedMeal: Sendable, Equatable {
    public let id: UUID
    public let eatenAt: Date
    public let eatenUtcOffsetSeconds: Int
    public let sentAt: Date
    public let sentTimeZone: TimeZone
    public let entryMethod: EntryMethod
    public let photoIds: [UUID]

    public init(
        id: UUID,
        eatenAt: Date,
        eatenUtcOffsetSeconds: Int,
        sentAt: Date,
        sentTimeZone: TimeZone,
        entryMethod: EntryMethod,
        photoIds: [UUID]
    ) {
        self.id = id
        self.eatenAt = eatenAt
        self.eatenUtcOffsetSeconds = eatenUtcOffsetSeconds
        self.sentAt = sentAt
        self.sentTimeZone = sentTimeZone
        self.entryMethod = entryMethod
        self.photoIds = photoIds
    }

    public enum EntryMethod: Sendable, Equatable {
        case captured(sentTextId: UUID?)
        case picked(sentTextId: UUID?)
        case written(sentTextId: UUID)
        case usualDish

        public var wireName: String {
            switch self {
            case .captured: "captured"
            case .picked: "picked"
            case .written: "written"
            case .usualDish: "usual_dish"
            }
        }

        public var sentTextId: UUID? {
            switch self {
            case .captured(let sentTextId), .picked(let sentTextId): sentTextId
            case .written(let sentTextId): sentTextId
            case .usualDish: nil
            }
        }

        init?(wireName: String, sentTextId: UUID?) {
            switch (wireName, sentTextId) {
            case ("captured", _): self = .captured(sentTextId: sentTextId)
            case ("picked", _): self = .picked(sentTextId: sentTextId)
            case ("written", let sentTextId?): self = .written(sentTextId: sentTextId)
            case ("usual_dish", _): self = .usualDish
            // swiftlint:disable:next no_default_in_switch - サーバーの名前は文字列で、知らない値が来る
            default: return nil
            }
        }
    }
}
