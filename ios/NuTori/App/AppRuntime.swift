import Foundation
import NuToriAPI
import NuToriCore
import SwiftData

@MainActor final class AppRuntime {
    let container: ModelContainer
    let recordSync: RecordSync
    /// バックグラウンド更新・回線・時計の変化を、同期の段取りに知らせる
    let syncTriggers: RecordSyncTriggers
    let model: RootModel
    /// 締め出しの記憶。締め出しの画面はこれを見て、すべての画面の上に出る
    let appLockout: AppLockout
    /// 記録忘れの通知を押したことを受け取る。通知の置き場は受け取り手を強く持たないので、ここで持つ
    let reminderTaps: MissedWeightReminderTapReceiver

    init(
        container: ModelContainer, recordSync: RecordSync, syncTriggers: RecordSyncTriggers,
        model: RootModel, appLockout: AppLockout, reminderTaps: MissedWeightReminderTapReceiver
    ) {
        self.container = container
        self.recordSync = recordSync
        self.syncTriggers = syncTriggers
        self.model = model
        self.appLockout = appLockout
        self.reminderTaps = reminderTaps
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
            // 一時的な失敗ではファイルを残してある。この回は開かず、次に開いたときにやり直す
            return nil
        } catch {
            // 作り直しても開けないストアでは、記録を見せられない
            fatalError("記録の置き場を作れない")
        }
    }

    /// 本番と UI テストで違う部品。配線は `assemble(_:)` が1つだけ持つ
    struct Parts {
        let store: SwiftDataSyncStore
        /// ビルド番号とビルドを受け付けたかを知らせる先、セッショントークンを受け取って、API クライアントを作る（API のトランスポートが違う）
        let makeClient:
            @Sendable (
                _ appBuildGate: AppBuildGate,
                _ sessionToken: @escaping @Sendable () async -> String?
            ) -> NuToriAPIClient
        let appLockoutStore: any AppLockoutStore
        let keychain: any SessionKeychain
        let deviceStore: UserDefaultsSignInDeviceStore
        let healthStore: any HealthStore
        let startBackgroundDelivery: @Sendable (@escaping @Sendable () async -> Void) async -> Void
        let appleCredentials: any AppleCredentialChecker
        let observation: ObservationSessions
        let mealPhotoFolders: MealPhotos.Folders
        /// 写真の縮小版を送るもの（本番はバックグラウンドの URLSession、UI テストはつながない差し替え）と、その結果
        let mealPhotoUploader: any MealPhotoUploader
        let finishedMealPhotoUploads: AsyncStream<(MealPhotoUpload, MealPhotoUploadResult)>
        /// 記録忘れの通知の置き場（本番は `UNUserNotificationCenter`、UI テストは置かない差し替え）
        let reminderCenter: any MissedWeightRecordReminderCenter
        /// 今とタイムゾーン（本番は端末の時計、UI テストは起動の値で止めた時計）
        let clock: DeviceClock
        /// StoreKit の口（本番は StoreKit 2、UI テストは App Store につながない差し替え）
        let subscriptionStore: any SubscriptionStore
    }

    /// 端末の境目の部品。端末の境目を本物にした UI テスト（`UITestLaunch` の `deviceBoundaries`）も、本番と同じこれを使う
    struct DeviceParts {
        let healthStore: any HealthStore
        let startBackgroundDelivery: @Sendable (@escaping @Sendable () async -> Void) async -> Void
        let reminderCenter: any MissedWeightRecordReminderCenter
        let subscriptionStore: any SubscriptionStore

        static func live() -> DeviceParts {
            let healthStore = HealthKitHealthStore()
            return DeviceParts(
                healthStore: healthStore,
                startBackgroundDelivery: { onWake in
                    await healthStore.startDeliveringUpdates(onWake: onWake)
                },
                reminderCenter: UserNotificationReminderCenter(),
                subscriptionStore: StoreKitSubscriptionStore()
            )
        }
    }

    private static func live() throws -> AppRuntime {
        let device = DeviceParts.live()
        let photoUploader = BackgroundMealPhotoUploader()
        // Sendable のクロージャからは MainActor の値を読めないので、先に取り出す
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
                healthStore: device.healthStore,
                startBackgroundDelivery: device.startBackgroundDelivery,
                appleCredentials: AppleIDCredentialChecker(),
                observation: ObservationSessions.live(),
                // 元の写真と送る縮小版はバックアップの対象に、取りに行った縮小版はシステムが空けてよい場所に置く
                mealPhotoFolders: MealPhotos.Folders(
                    originals: .applicationSupportDirectory.appending(
                        path: "meal-photos/originals"),
                    uploads: .applicationSupportDirectory.appending(path: "meal-photos/uploads"),
                    fetched: .cachesDirectory.appending(path: "meal-photos")
                ),
                mealPhotoUploader: photoUploader,
                finishedMealPhotoUploads: photoUploader.finishedUploads,
                reminderCenter: device.reminderCenter,
                clock: .live,
                subscriptionStore: device.subscriptionStore
            ))
    }

    static func assemble(_ parts: Parts) -> AppRuntime {
        let store = parts.store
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
            healthStore: parts.healthStore,
            errorReporting: observation.errorReporting,
            startBackgroundDelivery: parts.startBackgroundDelivery,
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
        let missedWeightRecordWatch = MissedWeightRecordWatch(
            cache: store,
            center: parts.reminderCenter,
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
            // 送ってからの経過は、止めた時計（UI テスト）でも進む単調な時計で測る
            clock: RecordSyncClock(
                now: clock.now, monotonicNow: { .now }, wait: { try await Task.sleep(for: $0) }),
            watchReply: { try await client.watchReply(sentTextId: $0) },
            reflection: reflector,
            accountSession: session,
            missedWeightRecordWatch: missedWeightRecordWatch,
            goalSetupNoticeKeeper: goalSetupNoticeKeeper,
            mealPhotos: mealPhotos,
            errorReporting: observation.errorReporting,
            importHealthChanges: { await health.importChanges() },
            takeStoreRecoveries: { store.takeRecoveries() }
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
            healthStore: parts.healthStore,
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
            }
        )
        let subscriptionPurchases = SubscriptionPurchases(
            store: parts.subscriptionStore,
            client: client,
            applyReportedChanges: { try await sync.applySubscriptionTransactionReport($0) },
            errorReporting: observation.errorReporting)
        // 起動したらすぐ聞き始める。聞き始める前に流れた取引は取りこぼす
        Task { await subscriptionPurchases.watchTransactionUpdates() }
        let model = RootModel(
            accountSession: session, recordSync: sync, reflector: reflector, health: health,
            missedWeightRecordWatch: missedWeightRecordWatch, goalSetup: goalSetup,
            termsAgreement: TermsAgreementPrompt(client: client, analytics: observation.analytics),
            subscriptionPurchases: subscriptionPurchases,
            clock: clock)
        let reminderTaps = MissedWeightReminderTapReceiver { [weak model] noticeId in
            Task { await model?.openFromReminder(noticeId: noticeId) }
        }
        return AppRuntime(
            container: store.container, recordSync: sync,
            syncTriggers: RecordSyncTriggers(recordSync: sync, health: health), model: model,
            appLockout: appLockout, reminderTaps: reminderTaps)
    }
}
