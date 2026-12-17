public import Foundation

public struct Notice: Hashable, Sendable {
    public let id: UUID
    public let kind: Kind
    public let issuedAt: Date
    public let timeZone: TimeZone
    public let response: Response?

    public init(
        id: UUID,
        kind: Kind,
        issuedAt: Date,
        timeZone: TimeZone,
        response: Response?
    ) {
        self.id = id
        self.kind = kind
        self.issuedAt = issuedAt
        self.timeZone = timeZone
        self.response = response
    }

    public var targetDay: CalendarDay? {
        kind.targetDay
    }

    public static func id(of kind: Kind) -> UUID {
        let name =
            switch kind {
            case .missedWeightRecord(let targetDay):
                "\(kind.storedName):\(targetDay.yearMonthDay)"
            case .goalSetup: kind.storedName
            }
        return NameBasedUUID.version5(namespace: idNamespace, name: name)
    }

    private static let idNamespace = UUID(uuidString: "C6E6CE2F-84F0-460C-BC4D-142C0B227A3A")!

    public enum Kind: Hashable, Sendable {
        case missedWeightRecord(targetDay: CalendarDay)
        case goalSetup

        public var storedName: String {
            switch self {
            case .missedWeightRecord: "missed-weight-record"
            case .goalSetup: "goal-setup"
            }
        }

        public var targetDay: CalendarDay? {
            switch self {
            case .missedWeightRecord(let targetDay): targetDay
            case .goalSetup: nil
            }
        }

        public init?(storedName: String, targetDay: CalendarDay?) {
            switch storedName {
            case "missed-weight-record":
                guard let targetDay else { return nil }
                self = .missedWeightRecord(targetDay: targetDay)
            case "goal-setup":
                self = .goalSetup
            // swiftlint:disable:next no_default_in_switch - 置き場の文字列は、知らない値を読めないとみなす
            default:
                return nil
            }
        }
    }

    public struct Response: Hashable, Sendable {
        public let respondedAt: Date
        public let timeZone: TimeZone

        public init(respondedAt: Date, timeZone: TimeZone) {
            self.respondedAt = respondedAt
            self.timeZone = timeZone
        }
    }

    public func responded(_ response: Response) -> Notice {
        Notice(id: id, kind: kind, issuedAt: issuedAt, timeZone: timeZone, response: response)
    }
}
