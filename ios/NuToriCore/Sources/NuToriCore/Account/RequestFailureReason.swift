public enum RequestFailureReason: Sendable, Equatable {
    case unreachable
    case retryLater

    init(_ error: any Error) {
        self = error.isUnreachableOrTimedOut ? .unreachable : .retryLater
    }
}
