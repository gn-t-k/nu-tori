public import Foundation

public struct SyncedSentTextStatus: Sendable, Equatable {
    public let sentTextId: UUID
    public let classification: Classification
    public let reply: Reply

    public init(sentTextId: UUID, classification: Classification, reply: Reply) {
        self.sentTextId = sentTextId
        self.classification = classification
        self.reply = reply
    }

    public enum Classification: String, Sendable, Equatable {
        case pending
        case meal
        case conversation
    }

    public enum Reply: Sendable, Equatable {
        case notRequested
        case awaiting
        case replied
        case halted(HaltReason)
        case failed(FailureReason)

        public init?(serverStatus: String, failureReason: String?, haltReason: String?) {
            switch serverStatus {
            case "none": self = .notRequested
            case "awaiting": self = .awaiting
            case "replied": self = .replied
            case "halted":
                guard let reason = HaltReason(serverValue: haltReason) else { return nil }
                self = .halted(reason)
            case "failed":
                guard let reason = failureReason.flatMap(FailureReason.init(rawValue:)) else {
                    return nil
                }
                self = .failed(reason)
            // swiftlint:disable:next no_default_in_switch - サーバーの名前は文字列で、知らない値が来る
            default: return nil
            }
        }

        public var serverValue: (status: String, failureReason: String?, haltReason: String?) {
            switch self {
            case .notRequested: ("none", nil, nil)
            case .awaiting: ("awaiting", nil, nil)
            case .replied: ("replied", nil, nil)
            case .halted(let reason): ("halted", nil, reason.rawValue)
            case .failed(let reason): ("failed", reason.rawValue, nil)
            }
        }
    }

    public enum HaltReason: String, Sendable, Equatable {
        case dailyLimit = "daily_limit"
        case subscriptionExpired = "subscription_expired"

        init?(serverValue: String?) {
            guard let serverValue else {
                self = .dailyLimit
                return
            }
            self.init(rawValue: serverValue)
        }
    }

    public enum FailureReason: String, Sendable, Equatable {
        case retriesExhausted = "retries_exhausted"
        case badRequest = "bad_request"
    }
}
