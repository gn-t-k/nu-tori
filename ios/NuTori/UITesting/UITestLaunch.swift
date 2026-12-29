#if DEBUG
    import Foundation
    import NuToriAPI
    import NuToriCore

    struct UITestLaunch {
        let account: Account
        let appleSignIn: AppleSignIn
        let api: API
        let healthAuthorization: UITestHealthStore.Authorization
        let healthResponds: Bool
        let healthLatestKilograms: Double?
        let healthWriteAuthorized: Bool
        let pickedPhotos: PickedPhotos?
        let lockoutDefaultsName: String?
        let composerDraftsName: String?
        let clock: DeviceClock
        let dayPassesOnReturn: Bool
        let cacheHoldsRecords: Bool
        let mealReminderNotified: Bool
        let weightReminderNotified: Bool
        let listingReplyLineCount: Int
        let pullsUntilMealEstimated: Int
        let localServer: LocalServer?
        let deviceBoundaries: DeviceBoundaries

        enum DeviceBoundaries {
            case substituted
            case live
        }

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
            guard let account = environment["UI_TEST_ACCOUNT"].flatMap(Account.init(rawValue:))
            else {
                return nil
            }
            return UITestLaunch(
                account: account,
                appleSignIn: environment["UI_TEST_APPLE_SIGN_IN"].flatMap(
                    AppleSignIn.init(rawValue:)) ?? .succeeded,
                api: environment["UI_TEST_API"].flatMap(API.init(rawValue:)) ?? .online,
                healthAuthorization: environment["UI_TEST_HEALTH_AUTHORIZATION"]
                    == "not-yet-requested" ? .notYetRequested : .alreadyRequested,
                healthResponds: environment["UI_TEST_HEALTH"] != "unresponsive",
                healthLatestKilograms: environment["UI_TEST_HEALTH_LATEST_KG"].flatMap(Double.init),
                healthWriteAuthorized: environment["UI_TEST_HEALTH_WRITE"] != "denied",
                pickedPhotos: PickedPhotos.Source(environment: environment).map {
                    PickedPhotos(
                        source: $0,
                        loadingSeconds: environment["UI_TEST_PICKED_PHOTOS_LOADING_SECONDS"]
                            .flatMap(Double.init) ?? 0)
                },
                lockoutDefaultsName: environment["UI_TEST_LOCKOUT_DEFAULTS"],
                composerDraftsName: environment["UI_TEST_COMPOSER_DRAFTS"],
                clock: frozenClock(environment["UI_TEST_NOW"]),
                dayPassesOnReturn: environment["UI_TEST_DAY_PASSES_ON_RETURN"] != nil,
                cacheHoldsRecords: environment["UI_TEST_CACHE_HOLDS_RECORDS"] != nil,
                mealReminderNotified: environment["UI_TEST_MEAL_REMINDER_NOTIFIED"] != nil,
                weightReminderNotified: environment["UI_TEST_WEIGHT_REMINDER_NOTIFIED"] != nil,
                listingReplyLineCount: environment["UI_TEST_LISTING_REPLY_LINE_COUNT"].flatMap(
                    Int.init) ?? 0,
                pullsUntilMealEstimated: environment["UI_TEST_MEAL_ESTIMATION_PULLS"].flatMap(
                    Int.init)
                    ?? 1,
                localServer: LocalServer(environment: environment),
                deviceBoundaries: environment["UI_TEST_DEVICE_BOUNDARIES"] == "live"
                    ? .live : .substituted
            )
        }

        struct PickedPhotos {
            let source: Source
            let loadingSeconds: Double

            enum Source {
                case solidColors(count: Int)
                case files([URL])
                case takenAt(exifDateTimes: [String])

                init?(environment: [String: String]) {
                    if let files = environment["UI_TEST_PICKED_PHOTO_FILES"] {
                        self = .files(
                            files.split(separator: "\n").map { URL(filePath: String($0)) })
                    } else if let takenAt = environment["UI_TEST_PICKED_PHOTOS_TAKEN_AT"] {
                        self = .takenAt(
                            exifDateTimes: takenAt.split(separator: ",").map(String.init))
                    } else if let count = environment["UI_TEST_PICKED_PHOTOS"].flatMap(Int.init) {
                        self = .solidColors(count: count)
                    } else {
                        return nil
                    }
                }
            }

            var count: Int {
                switch source {
                case .solidColors(let count): count
                case .files(let files): files.count
                case .takenAt(let exifDateTimes): exifDateTimes.count
                }
            }

            var jpegs: [Data] {
                switch source {
                case .solidColors(let count): UITestMealPhotos.jpegs(count: count)
                case .files(let files): UITestMealPhotos.jpegs(contentsOf: files)
                case .takenAt(let exifDateTimes): UITestMealPhotos.jpegs(takenAt: exifDateTimes)
                }
            }
        }

        var appleSignInResult: AppleSignInResult {
            switch appleSignIn {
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
            if cacheHoldsRecords {
                try store.prepareForUITest([pulledResult(of: scenario, kinds: store.recordKinds)])
            }
            let server = FakeSyncServer(scenario)
            let clock = dayPassesOnReturn ? self.clock.advancingDayOnReturn() : self.clock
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
                            suiteName: lockoutDefaultsName
                                ?? "app.nu-tori.ui-test.lockout.\(UUID().uuidString)")!),
                    keychain: InMemorySessionKeychain(
                        token: account.hasSession ? seededSession.token : nil),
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
                        drafts: composerDraftsName.map {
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
            switch deviceBoundaries {
            case .substituted:
                AppRuntime.DeviceParts(
                    healthStore: healthResponds
                        ? UITestHealthStore(
                            authorization: healthAuthorization,
                            latestKilograms: healthLatestKilograms,
                            writeAuthorized: healthWriteAuthorized,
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
                purchaseResult: api == .subscriptionExpired ? .succeeds : .cancels)
        }

        private func seededResults() throws -> [SyncBoxResult] {
            try account.pendingRecords(at: clock).map {
                try WeightRecordSyncing().saving(
                    $0,
                    enqueuing: PendingWeightRecordWrite(
                        enqueuedAt: clock.now(), write: .createWeightRecord($0)))
            } + [SyncBoxResult(syncState: seededSyncState())] + healthReadBeforeStopping()
        }

        private func healthReadBeforeStopping() -> [SyncBoxResult] {
            healthResponds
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
            guard account.hasSession, account.hasCompletedInitialPull else { return nil }
            let today = clock.today()
            return SyncState(
                afterSequence: 0,
                hasCompletedInitialPull: true,
                readableKinds: AppRecordKinds.registry.names,
                startedOn: TimelineDayText.startedOn(for: today), awaitedHistory: nil,
                completeFrom: nil
            )
        }

        enum Account: String {
            case signedOut = "signed-out"
            case signedIn = "signed-in"
            case signedInFetching = "signed-in-fetching"
            case signInAgain = "sign-in-again"
            case signInAgainWithPendingWrites = "sign-in-again-with-pending-writes"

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

        enum AppleSignIn: String {
            case succeeded
            case cancelled
            case failed
        }

        enum API: String {
            case online
            case offline
            case weightRecords = "weight-records"
            case previousDay = "previous-day"
            case previousDayPushOffline = "previous-day-push-offline"
            case previousDayPushRejected = "previous-day-push-rejected"
            case weightScreen = "weight-screen"
            case weightScreenPushRejected = "weight-screen-push-rejected"
            case dayRing = "day-ring"
            case unevenDays = "uneven-days"
            case mealEstimation = "meal-estimation"
            case mealEstimationRetry = "meal-estimation-retry"
            case mealEstimationRetryLimited = "meal-estimation-retry-limited"
            case mealFeedback = "meal-feedback"
            case amountQuestion = "amount-question"
            case mealEdit = "meal-edit"
            case mealNutritionLabel = "meal-nutrition-label"
            case mealIngredientEdit = "meal-ingredient-edit"
            case conversation
            case mealCorrection = "meal-correction"
            case personalNotes = "personal-notes"
            case personalNotesAtTotalLength = "personal-notes-at-total-length"
            case accountDeletionRateLimited = "account-deletion-rate-limited"
            case appBuildUnsupported = "app-build-unsupported"
            case goalSetup = "goal-setup"
            case goalSetupMissingValues = "goal-setup-missing-values"
            case weeklyReview = "weekly-review"
            case weeklyReviewMissingMeal = "weekly-review-missing-meal"
            case goalAchieved = "goal-achieved"
            case appStoreRating = "app-store-rating"
            case subscriptionExpired = "subscription-expired"
            case subscriptionExpiredTokenPending = "subscription-expired-token-pending"
            case usualDishes = "usual-dishes"
            case usualDishesPushOffline = "usual-dishes-push-offline"
            case usualDishesSubscriptionExpired = "usual-dishes-subscription-expired"
            case usualDishesLearning = "usual-dishes-learning"
            case listingSample = "listing-sample"
            case listingSamplePhotoEstimated = "listing-sample-photo-estimated"
            case listingSampleNutritionLabel = "listing-sample-nutrition-label"
            case listingSampleTextMeal = "listing-sample-text-meal"
            case listingSampleBeforeDinner = "listing-sample-before-dinner"
            case listingSampleBeforeWeighing = "listing-sample-before-weighing"
            case listingSampleBeforeGoal = "listing-sample-before-goal"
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
                    lastOpenedAt: nil, meals: mealReminderNotified ? notified : .none,
                    weight: weightReminderNotified ? notified : .none))
            return store
        }

        private func seededIsolatedDefaults() -> UserDefaults {
            let defaults = UserDefaults(suiteName: "app.nu-tori.ui-test.\(UUID().uuidString)")!
            defaults.set(true, forKey: UserDefaultsSignInDeviceStore.Key.hasOpened)
            if account.hasSession {
                defaults.set(
                    seededSession.accountId, forKey: UserDefaultsSignInDeviceStore.Key.accountId)
                defaults.set(
                    "stub-apple-user", forKey: UserDefaultsSignInDeviceStore.Key.appleUserId)
            }
            if account.hasSignInAgainMark {
                defaults.set(true, forKey: UserDefaultsSignInDeviceStore.Key.signInAgainMark)
            }
            return defaults
        }
    }
#endif
