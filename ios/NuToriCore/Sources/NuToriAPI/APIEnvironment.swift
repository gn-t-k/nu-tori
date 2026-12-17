public import Foundation

public enum APIEnvironment: Sendable {
    case development
    case production

    public var serverURL: URL {
        switch self {
        case .development: URL(string: "https://api-dev.nu-tori.app")!
        case .production: URL(string: "https://api.nu-tori.app")!
        }
    }
}
