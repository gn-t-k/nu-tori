#if DEBUG
    import NuToriAPI
    import NuToriCore

    extension PaywallActions {
        static var noop: PaywallActions {
            PaywallActions(
                purchases: SubscriptionPurchases(
                    store: UITestSubscriptionStore(purchaseResult: .cancels),
                    client: NuToriAPIClient(
                        serverURL: APIEnvironment.development.serverURL,
                        transport: FakeSyncServer(.init(records: [], startedOn: "2026-10-01")),
                        appBuildGate: AppBuildGate(build: 0, reportVerdict: { _ in }),
                        sessionToken: { nil }),
                    applyReportedChanges: { _ in },
                    errorReporting: PlaceholderErrorReportingSession(),
                    signedInAccountId: { nil }),
                capture: { _ in },
                storefront: .storeKit
            )
        }
    }
#endif
