public import Foundation

public enum QuickStart: String, Sendable {
    case camera
    case weightEntry = "weight-entry"
    case mealWriting = "meal-writing"

    private static let scheme = "nu-tori"

    public init?(url: URL) {
        guard url.scheme == Self.scheme, let host = url.host(), let start = Self(rawValue: host)
        else { return nil }
        self = start
    }

    public var url: URL {
        guard let url = URL(string: "\(Self.scheme)://\(rawValue)") else {
            preconditionFailure("\(Self.scheme)://\(rawValue)")
        }
        return url
    }
}
