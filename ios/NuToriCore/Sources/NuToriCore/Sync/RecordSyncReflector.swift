public import Foundation

@MainActor
public final class RecordSyncReflector: RecordSyncReflection {
    var onDestination: (SignInDestination) -> Void = { _ in }
    var onRejectedWrites: ([RejectedWrite]) -> Void = { _ in }
    var onReplacingRecord: (UUID) -> Void = { _ in }
    var onPendingAppearance: (PendingAppearance) -> Void = { _ in }
    var onReplyStreams: ([UUID: ReplyStream]) -> Void = { _ in }

    public init() {}

    @MainActor public func destinationChanged(_ destination: SignInDestination) async {
        onDestination(destination)
    }

    @MainActor public func writesRejected(_ writes: [RejectedWrite]) async {
        onRejectedWrites(writes)
    }

    @MainActor public func recordReplacing(id recordId: UUID) async {
        onReplacingRecord(recordId)
    }

    @MainActor public func pendingAppearanceChanged(_ appearance: PendingAppearance) async {
        onPendingAppearance(appearance)
    }

    @MainActor public func replyStreamsChanged(_ streams: [UUID: ReplyStream]) async {
        onReplyStreams(streams)
    }
}
