#if DEBUG
    import Foundation
    import NuToriAPI
    import NuToriCore

    struct UITestLaunch {
        let values: UITestLaunchValues
        let clock: DeviceClock
        let pullsUntilMealEstimated: Int
        let localServer: LocalServer?

        struct LocalServer {
            let url: URL
            let sessionToken: String
            let accountId: String

            init?(environment: [String: String]) {
                let names = ["UI_TEST_SERVER_URL", "UI_TEST_SESSION_TOKEN", "UI_TEST_ACCOUNT_ID"]
                guard names.contains(where: { environment[$0] != nil }) else { return nil }
                guard let url = environment["UI_TEST_SERVER_URL"].flatMap(URL.init(string:)),
                    let sessionToken = environment["UI_TEST_SESSION_TOKEN"],
                    let accountId = environment["UI_TEST_ACCOUNT_ID"]
                else {
                    preconditionFailure("\(names.joined(separator: "・")) は3つとも渡す")
                }
                self.url = url
                self.sessionToken = sessionToken
                self.accountId = accountId
            }
        }

        static var current: UITestLaunch? {
            let environment = ProcessInfo.processInfo.environment
            guard let values = UITestLaunchValues(environment: environment) else { return nil }
            return UITestLaunch(
                values: values,
                clock: frozenClock(values.now),
                pullsUntilMealEstimated: environment["UI_TEST_MEAL_ESTIMATION_PULLS"].flatMap(
                    Int.init)
                    ?? 1,
                localServer: LocalServer(environment: environment)
            )
        }

        var appleSignInResult: AppleSignInResult {
            switch values.appleSignIn {
            case .succeeded:
                .authorized(
                    AppleSignInCredential(
                        idToken: "stub-id-token",
                        nonce: "stub-nonce",
                        authorizationCode: "stub-authorization-code",
                        appleUserId: "stub-apple-user"
                    )
                )
            case .cancelled: .cancelled
            case .failed: .failed
            }
        }

        func runtime() throws -> AppRuntime {
            let store = try SwiftDataSyncStore(inMemory: true)
            let photoUploader = UITestMealPhotoUploader()
            let photoRoot = FileManager.default.temporaryDirectory.appending(
                path: "ui-test-meal-photos-\(UUID().uuidString)")
            let scenario = syncScenario()
            try store.prepareForUITest(seededResults())
            if values.cacheHoldsRecords {
                try store.prepareForUITest([pulledResult(of: scenario, kinds: store.recordKinds)])
            }
            let server = FakeSyncServer(scenario)
            let clock = values.dayPassesOnReturn ? self.clock.advancingDayOnReturn() : self.clock
            return AppRuntime.assemble(
                AppRuntime.Parts(
                    store: store,
                    makeClient: { [localServer] appBuildGate, sessionToken in
                        if let localServer {
                            return NuToriAPIClient(
                                serverURL: localServer.url,
                                appBuildGate: appBuildGate,
                                sessionToken: sessionToken
                            )
                        }
                        return NuToriAPIClient(
                            serverURL: APIEnvironment.development.serverURL,
                            transport: server,
                            appBuildGate: appBuildGate,
                            sessionToken: sessionToken
                        )
                    },
                    appLockoutStore: UserDefaultsAppLockoutStore(
                        defaults: UserDefaults(
                            suiteName: values.lockoutDefaultsName
                                ?? "app.nu-tori.ui-test.lockout.\(UUID().uuidString)")!),
                    keychain: InMemorySessionKeychain(
                        token: values.account.hasSession ? seededSession.token : nil),
                    deviceStore: UserDefaultsSignInDeviceStore(defaults: seededIsolatedDefaults()),
                    device: deviceParts(clock: clock),
                    appleCredentials: AuthorizedAppleCredentialChecker(),
                    observation: ObservationSessions(
                        analytics: PlaceholderAnalyticsSession(),
                        errorReporting: PlaceholderErrorReportingSession()
                    ),
                    mealPhotoFolders: MealPhotos.Folders(
                        originals: photoRoot.appending(path: "originals"),
                        uploads: photoRoot.appending(path: "uploads"),
                        fetched: photoRoot.appending(path: "fetched"),
                        drafts: values.composerDraftsName.map {
                            FileManager.default.temporaryDirectory.appending(
                                path: "ui-test-composer-drafts-\($0)")
                        } ?? photoRoot.appending(path: "drafts")
                    ),
                    mealPhotoUploader: photoUploader,
                    finishedMealPhotoUploads: photoUploader.finishedUploads,
                    clock: clock
                ))
        }

        private func deviceParts(clock: DeviceClock) -> AppRuntime.DeviceParts {
            switch values.deviceBoundaries {
            case .substituted:
                AppRuntime.DeviceParts(
                    healthStore: values.healthResponds
                        ? UITestHealthStore(
                            authorization: values.healthAuthorization,
                            latestKilograms: values.healthLatestKilograms,
                            writeAuthorized: values.healthWriteAuthorized,
                            clock: clock
                        ) as any HealthStore : UnresponsiveHealthStore(),
                    startBackgroundDelivery: { _ in },
                    reminderCenter: UITestReminderCenter(),
                    reminderHistory: seededReminderHistory(clock: clock),
                    subscriptionStore: subscriptionStore,
                    camera: UITestCamera()
                )
            case .live:
                .live()
            }
        }

        var subscriptionStore: UITestSubscriptionStore {
            UITestSubscriptionStore(
                purchaseResult: values.api == .subscriptionExpired ? .succeeds : .cancels)
        }

        private func seededResults() throws -> [SyncBoxResult] {
            try values.account.pendingRecords(at: clock).map {
                try WeightRecordSyncing().saving(
                    $0,
                    enqueuing: PendingWeightRecordWrite(
                        enqueuedAt: clock.now(), write: .createWeightRecord($0)))
            } + [SyncBoxResult(syncState: seededSyncState())] + healthReadBeforeStopping()
        }

        private func healthReadBeforeStopping() -> [SyncBoxResult] {
            values.healthResponds
                ? []
                : [SyncBoxResult(healthSyncStateUpdate: .anchor(HealthAnchor(data: Data([1]))))]
        }

        private func pulledResult(
            of scenario: FakeSyncServer.Scenario, kinds: [any SyncedRecordKind]
        ) -> SyncBoxResult {
            SyncBoxResult(
                kindChanges: kinds.map { kind in
                    KindChanges.owned(by: kind.name, in: scenario.records)
                }.filter { !$0.changes.isEmpty },
                syncState: SyncState(
                    afterSequence: 0,
                    hasCompletedInitialPull: true,
                    readableKinds: Set(kinds.map(\.name)),
                    startedOn: scenario.startedOn, awaitedHistory: nil, completeFrom: nil
                ))
        }

        private static func frozenClock(_ value: String?) -> DeviceClock {
            guard let value,
                let clock = DeviceClock.frozen(
                    atLaunchValue: value, in: .current, elapsed: DeviceClock.elapsedSinceCreated())
            else {
                preconditionFailure("UI_TEST_NOW を yyyy-MM-ddTHH:mm の形で渡す")
            }
            return clock
        }

        private func seededSyncState() -> SyncState? {
            guard values.account.hasSession, values.account.hasCompletedInitialPull else {
                return nil
            }
            let today = clock.today()
            return SyncState(
                afterSequence: 0,
                hasCompletedInitialPull: true,
                readableKinds: AppRecordKinds.registry.names,
                startedOn: TimelineDayText.startedOn(for: today), awaitedHistory: nil,
                completeFrom: nil
            )
        }

        private var seededSession: (token: String, accountId: String) {
            guard let localServer else {
                return (FakeSyncServer.sessionToken, FakeSyncServer.accountId)
            }
            return (localServer.sessionToken, localServer.accountId)
        }

        private func seededReminderHistory(clock: DeviceClock)
            -> UserDefaultsReminderHistoryStore
        {
            let store = UserDefaultsReminderHistoryStore(
                defaults: UserDefaults(suiteName: "app.nu-tori.ui-test.\(UUID().uuidString)")!)
            let notified = ReminderHistory.Notifications(
                scheduledFireDates: [], firstNotifiedAt: clock.now().addingTimeInterval(-60),
                lastNotifiedAt: nil)
            store.write(
                ReminderHistory(
                    lastOpenedAt: nil, meals: values.mealReminderNotified ? notified : .none,
                    weight: values.weightReminderNotified ? notified : .none))
            return store
        }

        private func seededIsolatedDefaults() -> UserDefaults {
            let defaults = UserDefaults(suiteName: "app.nu-tori.ui-test.\(UUID().uuidString)")!
            defaults.set(true, forKey: UserDefaultsSignInDeviceStore.Key.hasOpened)
            if values.account.hasSession {
                defaults.set(
                    seededSession.accountId, forKey: UserDefaultsSignInDeviceStore.Key.accountId)
                defaults.set(
                    "stub-apple-user", forKey: UserDefaultsSignInDeviceStore.Key.appleUserId)
            }
            if values.account.hasSignInAgainMark {
                defaults.set(true, forKey: UserDefaultsSignInDeviceStore.Key.signInAgainMark)
            }
            return defaults
        }
    }

    extension UITestLaunchValues.Account {
        fileprivate var hasSession: Bool {
            switch self {
            case .signedIn, .signedInFetching: true
            case .signedOut, .signInAgain, .signInAgainWithPendingWrites: false
            }
        }

        fileprivate var hasSignInAgainMark: Bool {
            switch self {
            case .signInAgain, .signInAgainWithPendingWrites: true
            case .signedOut, .signedIn, .signedInFetching: false
            }
        }

        fileprivate var hasCompletedInitialPull: Bool {
            switch self {
            case .signedInFetching: false
            case .signedOut, .signedIn, .signInAgain, .signInAgainWithPendingWrites: true
            }
        }

        fileprivate func pendingRecords(at clock: DeviceClock) -> [WeightRecord] {
            switch self {
            case .signInAgainWithPendingWrites:
                [
                    WeightRecord(
                        id: UUID(),
                        kilograms: 72.4,
                        instant: clock.now(),
                        timeZone: clock.timeZone(),
                        inputSource: .manual,
                        version: 1
                    )
                ]
            case .signedOut, .signedIn, .signedInFetching, .signInAgain: []
            }
        }
    }

    extension UITestLaunchValues.PickedPhotos {
        var count: Int {
            switch source {
            case .solidColors(let count): count
            case .files(let paths): paths.count
            case .takenAt(let exifDateTimes): exifDateTimes.count
            }
        }

        var jpegs: [Data] {
            switch source {
            case .solidColors(let count): UITestMealPhotos.jpegs(count: count)
            case .files(let paths):
                UITestMealPhotos.jpegs(contentsOf: paths.map { URL(filePath: $0) })
            case .takenAt(let exifDateTimes): UITestMealPhotos.jpegs(takenAt: exifDateTimes)
            }
        }
    }
#endif
