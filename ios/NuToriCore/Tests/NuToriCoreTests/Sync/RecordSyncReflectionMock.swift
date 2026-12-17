import Foundation
import NuToriCore
import Synchronization

final class RecordSyncReflectionMock: RecordSyncReflection, Sendable {
    let finishedSyncs = Tally()

    var destinations: [SignInDestination] {
        state.withLock { $0.destinations }
    }

    var appearances: [PendingAppearance] {
        state.withLock { $0.appearances }
    }

    var rejectedWrites: [RejectedWrite] {
        state.withLock { $0.rejectedWrites }
    }

    static func ok() -> RecordSyncReflectionMock {
        RecordSyncReflectionMock()
    }

    func destinationChanged(_ destination: SignInDestination) async {
        state.withLock { $0.destinations.append(destination) }
        finishedSyncs.add()
    }

    func writesRejected(_ writes: [RejectedWrite]) async {
        state.withLock { $0.rejectedWrites += writes }
    }

    func recordReplacing(id recordId: UUID) async {}

    func pendingAppearanceChanged(_ appearance: PendingAppearance) async {
        state.withLock { $0.appearances.append(appearance) }
    }

    func replyStreamsChanged(_ streams: [UUID: ReplyStream]) async {}

    private struct State {
        var destinations: [SignInDestination] = []
        var appearances: [PendingAppearance] = []
        var rejectedWrites: [RejectedWrite] = []
    }

    private let state = Mutex(State())

    private init() {}
}
