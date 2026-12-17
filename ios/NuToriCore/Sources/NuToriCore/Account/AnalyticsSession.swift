public protocol AnalyticsSession: Sendable {
    func identify(accountId: String) async
    func capture(_ event: ClientUsageEvent) async
    func flushPendingEvents() async
    func reset() async
}
