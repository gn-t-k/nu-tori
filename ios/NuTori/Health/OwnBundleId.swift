import Foundation

nonisolated enum OwnBundleId {
    static let value = Bundle.main.bundleIdentifier ?? "app.nu-tori"
}
