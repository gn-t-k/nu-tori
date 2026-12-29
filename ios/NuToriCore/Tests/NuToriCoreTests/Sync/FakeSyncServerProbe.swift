import Foundation
import HTTPTypes
import NuToriAPI
import OpenAPIRuntime
import Synchronization

final class FakeSyncServerProbe: ClientTransport, Sendable {
    let pullArrivals = Tally()

    var pullTimes: [Duration] {
        state.withLock { $0.pullTimes }
    }

    static func passing(_ scenario: FakeSyncServer.Scenario, clock: SteppingClock)
        -> FakeSyncServerProbe
    {
        FakeSyncServerProbe(scenario, clock: clock, pulls: .passing)
    }

    static func holdingPulls(_ scenario: FakeSyncServer.Scenario, clock: SteppingClock)
        -> FakeSyncServerProbe
    {
        FakeSyncServerProbe(scenario, clock: clock, pulls: .held([]))
    }

    func answerFromNowOn(as scenario: FakeSyncServer.Scenario) {
        state.withLock { $0.server = FakeSyncServer(scenario) }
    }

    func holdPullsFromNowOn() {
        state.withLock { $0.pulls = .held([]) }
    }

    func beforeAnsweringAccountDeletion(_ work: @escaping @Sendable () async -> Void) {
        state.withLock { $0.beforeAnsweringAccountDeletion = work }
    }

    func releasePulls() {
        let held = state.withLock { state in
            defer { state.pulls = .passing }
            switch state.pulls {
            case .passing: return [CheckedContinuation<Void, Never>]()
            case .held(let held): return held
            }
        }
        for pull in held {
            pull.resume()
        }
    }

    @concurrent func send(
        _ request: HTTPRequest,
        body: HTTPBody?,
        baseURL: URL,
        operationID: String
    ) async throws -> (HTTPResponse, HTTPBody?) {
        let server = state.withLock { $0.server }
        if request.path == "/v1/account", request.method == .delete {
            await state.withLock { $0.beforeAnsweringAccountDeletion }()
        }
        if request.path?.hasPrefix("/v1/sync/changes") == true {
            await withTaskCancellationHandler {
                await holdPull()
            } onCancel: {
                resumeHeldPulls()
            }
            if Task.isCancelled {
                throw URLError(.cancelled)
            }
        }
        return try await server.send(
            request, body: body, baseURL: baseURL, operationID: operationID)
    }

    private func holdPull() async {
        await withCheckedContinuation { pull in
            let passes = state.withLock { state in
                state.pullTimes.append(clock.elapsed)
                switch state.pulls {
                case .passing:
                    return true
                case .held where Task.isCancelled:
                    return true
                case .held(let held):
                    state.pulls = .held(held + [pull])
                    return false
                }
            }
            pullArrivals.add()
            if passes {
                pull.resume()
            }
        }
    }

    private func resumeHeldPulls() {
        let held = state.withLock { state in
            guard case .held(let held) = state.pulls else {
                return [CheckedContinuation<Void, Never>]()
            }
            state.pulls = .held([])
            return held
        }
        for pull in held {
            pull.resume()
        }
    }

    private enum Pulls {
        case passing
        case held([CheckedContinuation<Void, Never>])
    }

    private struct State {
        var pullTimes: [Duration] = []
        var pulls: Pulls
        var server: FakeSyncServer
        var beforeAnsweringAccountDeletion: @Sendable () async -> Void = {}
    }

    private let clock: SteppingClock
    private let state: Mutex<State>

    private init(_ scenario: FakeSyncServer.Scenario, clock: SteppingClock, pulls: Pulls) {
        self.clock = clock
        state = Mutex(State(pulls: pulls, server: FakeSyncServer(scenario)))
    }
}
