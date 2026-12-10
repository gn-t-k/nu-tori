public import Foundation

public struct SyncedNotice: Sendable, Equatable {
    public let id: UUID
    public let noticeType: NoticeType
    public let issuedAt: Date
    public let timeZone: TimeZone
    public let response: Response?

    public init(
        id: UUID,
        noticeType: NoticeType,
        issuedAt: Date,
        timeZone: TimeZone,
        response: Response?
    ) {
        self.id = id
        self.noticeType = noticeType
        self.issuedAt = issuedAt
        self.timeZone = timeZone
        self.response = response
    }

    public enum NoticeType: Sendable, Equatable {
        case missedWeightRecord(targetOn: String)
        case goalSetup

        public var serverName: String {
            switch self {
            case .missedWeightRecord: "missed_weight_record"
            case .goalSetup: "goal_setup"
            }
        }

        public var targetOn: String? {
            switch self {
            case .missedWeightRecord(let targetOn): targetOn
            case .goalSetup: nil
            }
        }

        init?(serverName: String, targetOn: String?) {
            switch serverName {
            case "missed_weight_record":
                guard let targetOn else { return nil }
                self = .missedWeightRecord(targetOn: targetOn)
            case "goal_setup":
                self = .goalSetup
            // swiftlint:disable:next no_default_in_switch - サーバーの名前は文字列で、知らない値が来る
            default:
                return nil
            }
        }
    }

    public struct Response: Sendable, Equatable {
        public let respondedAt: Date
        public let timeZone: TimeZone

        public init(respondedAt: Date, timeZone: TimeZone) {
            self.respondedAt = respondedAt
            self.timeZone = timeZone
        }
    }
}
