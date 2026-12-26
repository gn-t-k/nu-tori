public import Foundation

public struct Meal: Hashable, Sendable {
    public let id: UUID
    public let eatenAt: Date
    public let eatenUtcOffsetSeconds: Int
    public let sentAt: Date
    public let sentTimeZone: TimeZone
    public let entry: Entry
    public let photoIds: [UUID]
    public let caption: String?

    public init(
        id: UUID,
        eatenAt: Date,
        eatenUtcOffsetSeconds: Int,
        sentAt: Date,
        sentTimeZone: TimeZone,
        entry: Entry,
        photoIds: [UUID],
        caption: String?
    ) {
        self.id = id
        self.eatenAt = eatenAt
        self.eatenUtcOffsetSeconds = eatenUtcOffsetSeconds
        self.sentAt = sentAt
        self.sentTimeZone = sentTimeZone
        self.entry = entry
        self.photoIds = photoIds
        self.caption = caption
    }

    public init(id: UUID, draft: MealDraft) {
        self.init(
            id: id,
            eatenAt: draft.eatenAt,
            eatenUtcOffsetSeconds: draft.eatenUtcOffsetSeconds,
            sentAt: draft.sentAt,
            sentTimeZone: draft.sentTimeZone,
            entry: Entry(draft.entry),
            photoIds: draft.photoIds,
            caption: draft.caption
        )
    }

    public enum Entry: Hashable, Sendable {
        case captured
        case picked
        case written(sentTextId: UUID)
        case usualDish

        init(_ entry: MealDraft.Entry) {
            switch entry {
            case .captured: self = .captured
            case .picked: self = .picked
            }
        }

        public var isPhoto: Bool {
            switch self {
            case .captured, .picked: true
            case .written, .usualDish: false
            }
        }

        public var storedName: String {
            switch self {
            case .captured: "captured"
            case .picked: "picked"
            case .written: "written"
            case .usualDish: "usual_dish"
            }
        }

        public init?(storedName: String, sentTextId: UUID?) {
            switch (storedName, sentTextId) {
            case ("captured", _): self = .captured
            case ("picked", _): self = .picked
            case ("written", let sentTextId?): self = .written(sentTextId: sentTextId)
            case ("usual_dish", _): self = .usualDish
            // swiftlint:disable:next no_default_in_switch - 置き場の文字列は、知らない値を読めないとみなす
            default: return nil
            }
        }
    }

    // 推定の状態を持たない入口は、状態が届く前から、届くはずの状態として扱う（#1254）
    public var estimationStatusBeforeArrival: MealEstimationStatus? {
        switch entry {
        case .captured, .picked, .written: nil
        case .usualDish: .estimated
        }
    }

    public var sentTextId: UUID? {
        if case .written(let sentTextId) = entry { sentTextId } else { nil }
    }

    public var day: CalendarDay {
        CalendarDay(containing: eatenAt, utcOffsetSeconds: eatenUtcOffsetSeconds)
    }

    public var cardDay: CalendarDay {
        CalendarDay(containing: sentAt, in: sentTimeZone)
    }

    public var eatenTimeZone: TimeZone {
        // 時差は秒で持ち、ありうる幅（±18 時間）の中なので作れる
        TimeZone(secondsFromGMT: eatenUtcOffsetSeconds) ?? .gmt
    }

    public var eatenClockTime: ClockTime {
        ClockTime(containing: eatenAt, utcOffsetSeconds: eatenUtcOffsetSeconds)
    }
}
