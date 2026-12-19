import NuToriCore
import Synchronization

final class PublishedTodayGlances: Sendable {
    let publications = Tally()
    let withdrawals = Tally()

    var latest: TodayGlance? {
        state.withLock { $0 }
    }

    func publish(_ glance: TodayGlance?) {
        state.withLock { $0 = glance }
        publications.add()
        if glance == nil {
            withdrawals.add()
        }
    }

    private let state = Mutex<TodayGlance?>(nil)
}
