public struct AppBuildGate: Sendable {
    public let build: Int
    public let reportVerdict: @Sendable (AppBuildVerdict) async -> Void

    public init(build: Int, reportVerdict: @escaping @Sendable (AppBuildVerdict) async -> Void) {
        self.build = build
        self.reportVerdict = reportVerdict
    }

    @discardableResult
    func receive(statusCode: Int) async -> AppBuildVerdict {
        let received = AppBuildVerdict(statusCode: statusCode)
        await reportVerdict(received)
        return received
    }
}
