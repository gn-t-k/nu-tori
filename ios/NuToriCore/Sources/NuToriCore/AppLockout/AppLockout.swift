public import NuToriAPI
public import Observation

@MainActor
@Observable
public final class AppLockout {
    public private(set) var isLockedOut: Bool

    public init(currentBuild: Int, store: any AppLockoutStore) {
        self.currentBuild = currentBuild
        self.store = store
        switch store.lockedOutBuild() {
        case currentBuild?:
            isLockedOut = true
        case nil:
            isLockedOut = false
        case _?:
            store.forget()
            isLockedOut = false
        }
    }

    public func receive(_ verdict: AppBuildVerdict) {
        switch verdict {
        case .unsupported:
            store.remember(lockedOutBuild: currentBuild)
            isLockedOut = true
        case .supported:
            if store.lockedOutBuild() != nil {
                store.forget()
            }
            isLockedOut = false
        }
    }

    private let currentBuild: Int
    @ObservationIgnored private let store: any AppLockoutStore
}
