public actor GatedAnalyticsSession: AnalyticsSession {
    public init(forwarding: any AnalyticsSession) {
        self.forwarding = forwarding
    }

    public func identify(accountId: String) async {
        identified = true
        await forwarding.identify(accountId: accountId)
        if let pendingScreen {
            self.pendingScreen = nil
            await forwarding.capture(.screen(pendingScreen))
        }
    }

    public func capture(_ event: ClientUsageEvent) async {
        guard identified else {
            if case .screen(let screen) = event { pendingScreen = screen }
            return
        }
        await forwarding.capture(event)
    }

    public func flushPendingEvents() async {
        if Task.isCancelled { return }
        await forwarding.flushPendingEvents()
    }

    public func reset() async {
        identified = false
        pendingScreen = nil
        await forwarding.reset()
    }

    private let forwarding: any AnalyticsSession
    private var identified = false
    private var pendingScreen: ClientUsageEvent.Screen?
}
