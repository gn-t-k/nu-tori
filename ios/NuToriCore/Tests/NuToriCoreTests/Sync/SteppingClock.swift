import Synchronization

final class SteppingClock: Sendable {
    init() {
        let start = ContinuousClock.now
        self.start = start
        state = Mutex(State(now: start))
    }

    var elapsed: Duration {
        state.withLock { start.duration(to: $0.now) }
    }

    var sleeperCount: Int {
        state.withLock { $0.sleepers.count }
    }

    var now: @Sendable () -> ContinuousClock.Instant {
        { self.state.withLock { $0.now } }
    }

    var wait: @Sendable (Duration) async throws -> Void {
        { try await self.sleep(for: $0) }
    }

    func advance(by duration: Duration) async {
        await waitForSleeper()
        let due = state.withLock { state in
            state.now = state.now.advanced(by: duration)
            let due = state.sleepers.filter { $0.deadline <= state.now }
            state.sleepers.removeAll { $0.deadline <= state.now }
            return due
        }
        for sleeper in due {
            sleeper.resume.resume()
        }
    }

    func waitForSleeper() async {
        await withCheckedContinuation { arrival in
            let hasSleeper = state.withLock { state in
                if state.sleepers.isEmpty {
                    state.arrival = arrival
                }
                return !state.sleepers.isEmpty
            }
            if hasSleeper {
                arrival.resume()
            }
        }
    }

    private func sleep(for duration: Duration) async throws {
        let id = state.withLock { state -> Int in
            state.lastSleeperId += 1
            return state.lastSleeperId
        }
        try await withTaskCancellationHandler {
            try await withCheckedThrowingContinuation {
                (sleeper: CheckedContinuation<Void, any Error>) in
                let arrival = state.withLock { state -> CheckedContinuation<Void, Never>? in
                    if state.cancelledBeforeSleeping.remove(id) != nil {
                        sleeper.resume(throwing: CancellationError())
                        return nil
                    }
                    state.sleepers.append(
                        Sleeper(id: id, deadline: state.now.advanced(by: duration), resume: sleeper)
                    )
                    defer { state.arrival = nil }
                    return state.arrival
                }
                arrival?.resume()
            }
        } onCancel: {
            let cancelled = state.withLock { state -> Sleeper? in
                guard let index = state.sleepers.firstIndex(where: { $0.id == id }) else {
                    state.cancelledBeforeSleeping.insert(id)
                    return nil
                }
                return state.sleepers.remove(at: index)
            }
            cancelled?.resume.resume(throwing: CancellationError())
        }
    }

    private struct State {
        var now: ContinuousClock.Instant
        var sleepers: [Sleeper] = []
        var lastSleeperId = 0
        var cancelledBeforeSleeping: Set<Int> = []
        var arrival: CheckedContinuation<Void, Never>?
    }

    private struct Sleeper {
        let id: Int
        let deadline: ContinuousClock.Instant
        let resume: CheckedContinuation<Void, any Error>
    }

    private let start: ContinuousClock.Instant
    private let state: Mutex<State>
}
