public import Foundation

public enum ReplyStreamEvent: Sendable, Equatable {
    case replyStarted(replyId: UUID)
    case textDelta(String)
    case textDiscarded
    case replied(replyId: UUID)
    case classifiedAsMeal
    case replyHalted
    case replyFailed(SyncedSentTextStatus.FailureReason)

    public var isOutcome: Bool {
        switch self {
        case .replyStarted, .textDelta, .textDiscarded: false
        case .replied, .classifiedAsMeal, .replyHalted, .replyFailed: true
        }
    }

    init(_ event: Components.Schemas.ReplyStreamEvent) throws {
        switch event {
        case .replyStarted(let started):
            self = .replyStarted(replyId: try Self.uuid(started.replyId))
        case .textDelta(let delta):
            self = .textDelta(delta.text)
        case .textDiscarded:
            self = .textDiscarded
        case .replied(let replied):
            self = .replied(replyId: try Self.uuid(replied.replyId))
        case .classifiedAsMeal:
            self = .classifiedAsMeal
        case .replyHalted:
            self = .replyHalted
        case .replyFailed(let failed):
            let reason: SyncedSentTextStatus.FailureReason =
                switch failed.failureReason {
                case .retriesExhausted: .retriesExhausted
                case .badRequest: .badRequest
                }
            self = .replyFailed(reason)
        }
    }

    private static func uuid(_ text: String) throws -> UUID {
        guard let id = UUID(uuidString: text) else {
            throw NuToriAPIClient.MalformedResponseError(reason: "返事の ID が UUID でない: \(text)")
        }
        return id
    }
}
