import Foundation
import NuToriAPI
import NuToriCore
import SwiftData

@MainActor final class AppRuntime {
    let container: ModelContainer
    let timelineCache: TimelineCache
    let recordSync: RecordSync
    let syncTriggers: RecordSyncTriggers
    let model: RootModel
    let appLockout: AppLockout
    // 通知の置き場は受け取り手を強く持たないので、ここで持つ
    let reminderTaps: ReminderTapReceiver
    let camera: any CameraHardware

    init(
        container: ModelContainer, timelineCache: TimelineCache, recordSync: RecordSync,
        syncTriggers: RecordSyncTriggers, model: RootModel, appLockout: AppLockout,
        reminderTaps: ReminderTapReceiver, camera: any CameraHardware
    ) {
        self.container = container
        self.timelineCache = timelineCache
        self.recordSync = recordSync
        self.syncTriggers = syncTriggers
        self.model = model
        self.appLockout = appLockout
        self.reminderTaps = reminderTaps
        self.camera = camera
    }

    static func forThisLaunch() -> AppRuntime? {
        do {
            #if DEBUG
                if let launch = UITestLaunch.current {
                    return try launch.runtime()
                }
            #endif
            return try live()
        } catch is SwiftDataSyncStore.NotOpened {
            return nil
        } catch {
            fatalError("記録の置き場を作れない")
        }
    }

    struct Parts {
        let store: SwiftDataSyncStore
        let makeClient:
            @Sendable (
                _ appBuildGate: AppBuildGate,
                _ sessionToken: @escaping @Sendable () async -> String?
            ) -> NuToriAPIClient
        let appLockoutStore: any AppLockoutStore
        let keychain: any SessionKeychain
        let deviceStore: UserDefaultsSignInDeviceStore
        let device: DeviceParts
        let appleCredentials: any AppleCredentialChecker
        let observation: ObservationSessions
        let mealPhotoFolders: MealPhotos.Folders
        let mealPhotoUploader: any MealPhotoUploader
        let finishedMealPhotoUploads: AsyncStream<(MealPhotoUpload, MealPhotoUploadResult)>
        let clock: DeviceClock
    }

    struct DeviceParts {
        let healthStore: any HealthStore
        let startBackgroundDelivery: @Sendable (@escaping @Sendable () async -> Void) async -> Void
        let reminderCenter: any RecordReminderCenter
        let reminderHistory: any ReminderHistoryStore
        let subscriptionStore: any SubscriptionStore
        let camera: any CameraHardware

        static func live() -> DeviceParts {
            let healthStore = HealthKitHealthStore()
            return DeviceParts(
                healthStore: healthStore,
                startBackgroundDelivery: { onWake in
                    await healthStore.startDeliveringUpdates(onWake: onWake)
                },
                reminderCenter: UserNotificationReminderCenter(),
                reminderHistory: UserDefaultsReminderHistoryStore(defaults: .standard),
                subscriptionStore: StoreKitSubscriptionStore(),
                camera: BuiltInCamera()
            )
        }
    }

    private static func live() throws -> AppRuntime {
        let photoUploader = BackgroundMealPhotoUploader()
        let environment = APIEnvironment.forThisBuild
        return assemble(
            Parts(
                store: try SwiftDataSyncStore(inMemory: false),
                makeClient: {
                    NuToriAPIClient(environment: environment, appBuildGate: $0, sessionToken: $1)
                },
                appLockoutStore: UserDefaultsAppLockoutStore(defaults: .standard),
                keychain: KeychainSessionKeychain(),
                deviceStore: UserDefaultsSignInDeviceStore(defaults: .standard),
                device: .live(),
                appleCredentials: AppleIDCredentialChecker(),
                observation: ObservationSessions.live(),
                mealPhotoFolders: MealPhotos.Folders(
                    originals: .applicationSupportDirectory.appending(
                        path: "meal-photos/originals"),
                    uploads: .applicationSupportDirectory.appending(path: "meal-photos/uploads"),
                    fetched: .cachesDirectory.appending(path: "meal-photos"),
                    drafts: .applicationSupportDirectory.appending(path: "meal-photos/drafts")
                ),
                mealPhotoUploader: photoUploader,
                finishedMealPhotoUploads: photoUploader.finishedUploads,
                clock: .live
            ))
    }

    static func assemble(_ parts: Parts) -> AppRuntime {
        let store = parts.store
        Task { await store.timelineCache.refresh([], from: store) }
        let keychain = parts.keychain
        let deviceStore = parts.deviceStore
        let observation = parts.observation
        let clock = parts.clock
        let appBuild = Bundle.main.appBuild
        let appLockout = AppLockout(currentBuild: appBuild, store: parts.appLockoutStore)
        let client = parts.makeClient(
            AppBuildGate(build: appBuild) { await appLockout.receive($0) },
            { try? await keychain.sessionToken() }
        )
        let health = HealthSyncSession.live(
            syncStore: store,
            healthStore: parts.device.healthStore,
            errorReporting: observation.errorReporting,
            startBackgroundDelivery: parts.device.startBackgroundDelivery,
            clock: clock
        )
        let mealPhotos = MealPhotos(
            folders: parts.mealPhotoFolders,
            uploader: parts.mealPhotoUploader,
            downscale: { try MealPhotoThumbnail.jpeg(from: $0) },
            client: client,
            errorReporting: observation.errorReporting
        )
        let session = AccountSession(
            client: client,
            keychain: keychain,
            deviceStore: deviceStore,
            syncStore: store,
            appleCredentials: parts.appleCredentials,
            backgroundTransfers: mealPhotos,
            healthAnchors: store,
            analytics: observation.analytics,
            errorReporting: observation.errorReporting,
            timeZone: clock.timeZone,
            analyticsFlushTimeout: .seconds(3)
        )
        let recordReminderWatch = RecordReminderWatch(
            cache: store,
            center: parts.device.reminderCenter,
            history: parts.device.reminderHistory,
            timeZone: clock.timeZone,
            now: clock.now,
            errorReporting: observation.errorReporting
        )
        let goalSetupNoticeKeeper = GoalSetupNoticeKeeper(
            cache: store,
            timeZone: clock.timeZone,
            now: clock.now,
            errorReporting: observation.errorReporting
        )
        let reflector = RecordSyncReflector()
        let sync = RecordSync(
            store: store,
            engines: DeviceSyncEngineSource(
                store: store, client: client, keychain: keychain, deviceStore: deviceStore,
                clock: clock, errorReporting: observation.errorReporting,
                healthEngine: health.engine, mealPhotos: mealPhotos),
            clock: RecordSyncClock(
                now: clock.now, timeZone: clock.timeZone, monotonicNow: { .now },
                wait: { try await Task.sleep(for: $0) }),
            watchReply: { try await client.watchReply(sentTextId: $0) },
            reflection: reflector,
            accountSession: session,
            recordReminderWatch: recordReminderWatch,
            goalSetupNoticeKeeper: goalSetupNoticeKeeper,
            mealPhotos: mealPhotos,
            errorReporting: observation.errorReporting,
            importHealthChanges: { await health.importChanges() },
            takeStoreRecoveries: { store.takeRecoveries() },
            publishTodayGlance: { glance in
                if let glance {
                    await TodayGlanceFile.put(glance)
                } else {
                    await TodayGlanceFile.clear()
                }
            }
        )
        let finishedUploads = parts.finishedMealPhotoUploads
        Task {
            for await (upload, result) in finishedUploads {
                if await mealPhotos.finishUpload(upload, with: result) {
                    await sync.followEstimationAfterSending()
                }
            }
        }
        health.bindWakeHandler { [weak sync] in
            try? await sync?.importHealthAndSendPending()
        }
        let goalSetupHealth = GoalSetupHealthReader(
            healthStore: parts.device.healthStore,
            ownBundleId: OwnBundleId.value,
            timeZone: clock.timeZone,
            now: clock.now,
            errorReporting: observation.errorReporting
        )
        let goalSetup = GoalSetupSession(
            today: clock.today,
            start: { try await sync.goalSetupStart(today: $0) },
            makeFlow: { start in
                GoalSetupFlow(
                    start: start,
                    client: client,
                    records: sync,
                    health: goalSetupHealth,
                    timeZone: clock.timeZone,
                    now: clock.now,
                    wait: { try await Task.sleep(for: $0) },
                    errorReporting: observation.errorReporting,
                    observe: { observation in
                        Task { await session.capture(.goalSetup(observation)) }
                    }
                )
            },
            ease: GoalEaseFlow(
                client: client, records: sync, timeZone: clock.timeZone,
                errorReporting: observation.errorReporting)
        )
        let subscriptionPurchases = SubscriptionPurchases(
            store: parts.device.subscriptionStore,
            client: client,
            applyReportedChanges: { try await sync.applySubscriptionTransactionReport($0) },
            errorReporting: observation.errorReporting,
            signedInAccountId: { await session.signedInAccountId() })
        // 起動したらすぐ聞き始める。聞き始める前に流れた取引は取りこぼす
        Task { await subscriptionPurchases.watchTransactionUpdates() }
        let model = RootModel(
            accountSession: session, recordSync: sync, reflector: reflector, health: health,
            recordReminderWatch: recordReminderWatch,
            composerDraft: ComposerDraftKeeper(
                photos: mealPhotos, isRecorded: { await sync.hasMeal(id: $0) },
                errorReporting: observation.errorReporting, now: clock.now),
            goalSetup: goalSetup,
            termsAgreement: TermsAgreementPrompt(client: client, analytics: observation.analytics),
            subscriptionPurchases: subscriptionPurchases,
            clock: clock)
        let reminderTaps = ReminderTapReceiver(
            onTap: { [weak model] tap in Task { await model?.openFromReminder(tap) } },
            onTurnOff: { [weak model] topic in await model?.perform(topic.turningOff) })
        return AppRuntime(
            container: store.container, timelineCache: store.timelineCache, recordSync: sync,
            syncTriggers: RecordSyncTriggers(recordSync: sync, health: health), model: model,
            appLockout: appLockout, reminderTaps: reminderTaps, camera: parts.device.camera)
    }
}
