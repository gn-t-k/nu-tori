import Foundation

extension Bundle {
    nonisolated var appBuild: Int {
        (object(forInfoDictionaryKey: "CFBundleVersion") as? String).flatMap { Int($0) } ?? 0
    }
}
