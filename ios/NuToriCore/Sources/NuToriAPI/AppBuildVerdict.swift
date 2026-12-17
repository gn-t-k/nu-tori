public enum AppBuildVerdict: Sendable, Equatable {
    case supported
    case unsupported

    public static let unsupportedStatusCode = 426

    public init(statusCode: Int) {
        self = statusCode == Self.unsupportedStatusCode ? .unsupported : .supported
    }
}
