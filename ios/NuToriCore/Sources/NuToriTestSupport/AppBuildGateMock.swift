public import NuToriAPI
import Synchronization

public final class AppBuildGateMock: Sendable {
    public let build: Int

    public var verdicts: [AppBuildVerdict] {
        recorded.withLock { $0 }
    }

    public static func ok(build: Int) -> AppBuildGateMock {
        AppBuildGateMock(build: build)
    }

    public var gate: AppBuildGate {
        AppBuildGate(build: build) { verdict in
            self.recorded.withLock { $0.append(verdict) }
        }
    }

    private let recorded = Mutex<[AppBuildVerdict]>([])

    private init(build: Int) {
        self.build = build
    }
}
