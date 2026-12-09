public import Foundation

public protocol RecordSyncReflection: Sendable {
    func destinationChanged(_ destination: SignInDestination) async

    func writesRejected(_ writes: [RejectedWrite]) async

    func recordReplacing(id recordId: UUID) async

    func pendingAppearanceChanged(_ appearance: PendingAppearance) async

    func replyStreamsChanged(_ streams: [UUID: ReplyStream]) async
}
