import NuToriCore

final class AppLockoutStoreMock: AppLockoutStore, @unchecked Sendable {
    private(set) var build: Int?

    static func ok(lockedOutBuild: Int?) -> AppLockoutStoreMock {
        AppLockoutStoreMock(build: lockedOutBuild)
    }

    func lockedOutBuild() -> Int? {
        build
    }

    func remember(lockedOutBuild build: Int) {
        self.build = build
    }

    func forget() {
        build = nil
    }

    private init(build: Int?) {
        self.build = build
    }
}
