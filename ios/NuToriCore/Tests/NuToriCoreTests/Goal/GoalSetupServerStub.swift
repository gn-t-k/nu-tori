import Foundation
import HTTPTypes
import NuToriTestSupport
import Synchronization

final class GoalSetupServerStub: Sendable {
    enum Answer: Sendable {
        case json(String)
        case rejected(HTTPResponse.Status, code: String)
        case offline
        case held(Gate, json: String)
    }

    final class Gate: Sendable {
        func open() {
            let waiting = state.withLock { state in
                state.isOpen = true
                defer { state.waiting = [] }
                return state.waiting
            }
            for continuation in waiting {
                continuation.resume()
            }
        }

        func wait() async {
            await withCheckedContinuation { continuation in
                let isOpen = state.withLock { state in
                    if !state.isOpen {
                        state.waiting.append(continuation)
                    }
                    return state.isOpen
                }
                if isOpen {
                    continuation.resume()
                }
            }
        }

        private struct State {
            var isOpen = false
            var waiting: [CheckedContinuation<Void, Never>] = []
        }

        private let state = Mutex(State())
    }

    init(_ answers: [String: [Answer]]) {
        let queue = Queue(answers)
        self.queue = queue
        transport = .goalSetup { endpoint, _ in try await queue.respond(endpoint) }
    }

    let transport: ClientTransportMock

    func replace(_ endpoint: String, with answer: Answer) {
        queue.replace(endpoint, with: answer)
    }

    func bodies(_ endpoint: String) -> [String] {
        transport.requests.filter { $0.request.path?.hasSuffix("/" + endpoint) == true }.compactMap(
            \.body)
    }

    private let queue: Queue
}

private final class Queue: Sendable {
    init(_ answers: [String: [GoalSetupServerStub.Answer]]) {
        state = Mutex(answers)
    }

    func replace(_ endpoint: String, with answer: GoalSetupServerStub.Answer) {
        state.withLock { $0[endpoint] = [answer] }
    }

    func respond(_ endpoint: String) async throws -> (status: HTTPResponse.Status, json: String?) {
        let answer: GoalSetupServerStub.Answer? = state.withLock { answers in
            guard let queue = answers[endpoint], let first = queue.first else { return nil }
            if queue.count > 1 {
                answers[endpoint] = Array(queue.dropFirst())
            }
            return first
        }
        switch answer {
        case nil:
            return (.notFound, nil)
        case .json(let json):
            return (.ok, json)
        case .rejected(let status, let code):
            return (status, #"{"code":"\#(code)"}"#)
        case .offline:
            throw URLError(.notConnectedToInternet)
        case .held(let gate, let json):
            await gate.wait()
            return (.ok, json)
        }
    }

    private let state: Mutex<[String: [GoalSetupServerStub.Answer]]>
}
