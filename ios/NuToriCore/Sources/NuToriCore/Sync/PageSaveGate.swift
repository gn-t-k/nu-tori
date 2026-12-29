import Synchronization

public final class PageSaveGate: Sendable {
    public init() {}

    public func savingPage<Value>(_ save: () async throws -> Value) async rethrows -> Value {
        await enter { state, turn in
            guard state.isSavingPage || state.accessCount > 0 else {
                state.isSavingPage = true
                return true
            }
            state.waitingPages.append(turn)
            return false
        }
        defer { finishPage() }
        return try await save()
    }

    public func accessing<Value>(_ access: () async throws -> Value) async rethrows -> Value {
        await enter { state, turn in
            guard state.isSavingPage || !state.waitingPages.isEmpty else {
                state.accessCount += 1
                return true
            }
            state.waitingAccesses.append(turn)
            return false
        }
        defer { finishAccess() }
        return try await access()
    }

    private typealias Turn = CheckedContinuation<Void, Never>

    private struct State {
        var isSavingPage = false
        var accessCount = 0
        var waitingPages: [Turn] = []
        var waitingAccesses: [Turn] = []
    }

    private let state = Mutex(State())

    private func enter(_ begin: (inout State, Turn) -> Bool) async {
        await withCheckedContinuation { turn in
            if state.withLock({ begin(&$0, turn) }) {
                turn.resume()
            }
        }
    }

    private func finishPage() {
        let turns = state.withLock { state in
            state.isSavingPage = false
            guard state.waitingAccesses.isEmpty else {
                state.accessCount = state.waitingAccesses.count
                defer { state.waitingAccesses = [] }
                return state.waitingAccesses
            }
            return Self.startNextPage(in: &state)
        }
        for turn in turns {
            turn.resume()
        }
    }

    private func finishAccess() {
        let turns = state.withLock { state in
            state.accessCount -= 1
            return state.accessCount == 0 ? Self.startNextPage(in: &state) : []
        }
        for turn in turns {
            turn.resume()
        }
    }

    private static func startNextPage(in state: inout State) -> [Turn] {
        guard !state.waitingPages.isEmpty else { return [] }
        state.isSavingPage = true
        return [state.waitingPages.removeFirst()]
    }
}
