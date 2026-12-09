public struct SentTextStatus: Hashable, Sendable {
    public let classification: Classification
    public let reply: Reply

    public init(classification: Classification, reply: Reply) {
        self.classification = classification
        self.reply = reply
    }

    public enum Classification: Hashable, Sendable {
        case pending
        case meal
        case conversation
    }

    public enum Reply: Hashable, Sendable {
        case notRequested
        case awaiting
        case replied
        case halted(HaltReason)
        case failed(FailureReason)
    }

    public enum HaltReason: Hashable, Sendable {
        case dailyLimit
        case subscriptionExpired
    }

    public enum FailureReason: Hashable, Sendable {
        case retriesExhausted
        case badRequest
    }
}
