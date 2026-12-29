import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Synchronization
import Testing

extension RootModelTests {
    @MainActor
    @Suite("取りに行く同期の応答を待つあいだに、サインアウトしたとき")
    struct SignOutDuringSync {
        let sync: HeldSync

        init() async throws {
            sync = try await HeldSync()
            await sync.device.model.signOut()
        }

        @Test("同期が終わっても、サインインの画面のままであること", .timeLimit(.minutes(1)))
        func staysOnSignIn() async {
            await sync.finish()

            #expect(
                sync.device.model.screen
                    == .signIn(.signInAgain(hasPendingWrites: false), .ready))
        }

        @Test("別の人がサインインしても、前の人の記録が混ざらないこと", .timeLimit(.minutes(1)))
        func keepsAccountsApart() async {
            let device = sync.device
            sync.probe.answerFromNowOn(as: .init(records: [], startedOn: "2026-09-22"))
            let signingIn = Task {
                await device.model.signIn(with: .authorized(.fixture()))
            }
            while device.store.eraseAllCount == 0 { await Task.yield() }

            await sync.finish()
            await signingIn.value

            #expect(device.store.records.isEmpty)
        }
    }

    @MainActor
    @Suite("アカウントの削除の応答を待つあいだに、次の同期が始まったとき")
    struct SyncDuringDeletion {
        let probe = FakeSyncServerProbe.passing(
            .init(records: [], startedOn: "2026-09-22"), clock: SteppingClock())
        let device: RootModelDevice

        init() async throws {
            device = try RootModelDevice(probe: probe)
            await device.model.open()
            probe.answerFromNowOn(
                as: .init(
                    records: [.weightRecord(HeldSync.previousPersons)], startedOn: "2026-09-22"))
            probe.holdPullsFromNowOn()
        }

        @Test("同期が終わっても、サインインの画面のままで、記録が端末に戻らないこと", .timeLimit(.minutes(1)))
        func leavesNothing() async {
            let model = device.model
            let reopening = Mutex<Task<Void, Never>?>(nil)
            let nextPull = probe.pullTimes.count + 1
            probe.beforeAnsweringAccountDeletion { [probe] in
                reopening.withLock { $0 = Task { await model.reopenIfSignedIn() } }
                await probe.pullArrivals.reaches(nextPull)
            }

            let failure = await model.deleteAccount()
            probe.releasePulls()
            await reopening.withLock { $0 }?.value

            #expect(failure == nil)
            #expect(model.screen == .signIn(.introduction, .ready))
            #expect(device.store.records.isEmpty)
        }
    }

    @MainActor
    @Suite("取りに行く同期の応答を待つあいだに、Apple ID との連携を止めて戻ったとき")
    struct RevocationDuringSync {
        let sync: HeldSync

        init() async throws {
            sync = try await HeldSync()
            sync.appleCredentials.answerFromNowOn(as: .revoked)
            await sync.device.model.reopenIfSignedIn()
        }

        @Test("同期が終わっても、サインインの画面のままであること", .timeLimit(.minutes(1)))
        func staysOnSignIn() async {
            await sync.finish()

            #expect(
                sync.device.model.screen
                    == .signIn(.signInAgain(hasPendingWrites: false), .ready))
        }
    }

    @MainActor
    @Suite("取りに行く同期の応答を待つあいだに、セッションのトークンを消せなかったとき")
    struct TokenDeletionFailureDuringSync {
        let sync: HeldSync

        init() async throws {
            sync = try await HeldSync()
            sync.keychain.failDeletionsFromNowOn(with: URLError(.unknown))
        }

        @Test("サインアウトしたら、同期が終わっても、サインインの画面のままであること", .timeLimit(.minutes(1)))
        func staysOnSignInAfterSignOut() async {
            await sync.device.model.signOut()
            await sync.finish()

            #expect(
                sync.device.model.screen
                    == .signIn(.signInAgain(hasPendingWrites: true), .ready))
        }

        @Test("アカウントを消したら、同期が終わっても、サインインの画面のままであること", .timeLimit(.minutes(1)))
        func staysOnSignInAfterDeletion() async {
            _ = await sync.device.model.deleteAccount()
            await sync.finish()

            #expect(sync.device.model.screen == .signIn(.introduction, .ready))
        }
    }

    @MainActor
    @Suite("アプリに戻って Apple ID との連携を確かめているあいだに、サインインを終えたとき")
    struct EndingDuringCredentialCheck {
        let device: RootModelDevice
        let reopening: Task<Void, Never>
        let answering = Tally()

        init() async throws {
            let appleCredentials = AppleCredentialCheckerMock.ok()
            let device = try RootModelDevice(appleCredentials: appleCredentials)
            self.device = device
            await device.model.open()
            let checking = Tally()
            appleCredentials.beforeAnswering { [answering] in
                checking.add()
                await answering.reaches(1)
            }
            reopening = Task { await device.model.reopenIfSignedIn() }
            await checking.reaches(1)
        }

        @Test("サインアウトしたら、連携していると分かっても、サインインの画面のままであること", .timeLimit(.minutes(1)))
        func staysOnSignInAfterSignOut() async {
            await device.model.signOut()
            answering.add()
            await reopening.value

            #expect(
                device.model.screen == .signIn(.signInAgain(hasPendingWrites: false), .ready))
        }

        @Test("アカウントを消したら、連携していると分かっても、サインインの画面のままであること", .timeLimit(.minutes(1)))
        func staysOnSignInAfterDeletion() async {
            _ = await device.model.deleteAccount()
            answering.add()
            await reopening.value

            #expect(device.model.screen == .signIn(.introduction, .ready))
        }
    }

    @MainActor
    @Suite("初めての取得の途中でサインアウトし、1時間あとに別の人がサインインしたとき")
    struct NextPersonsInitialPull {
        let device: RootModelDevice

        init() async throws {
            let now = Mutex(Date(timeIntervalSince1970: 1_790_000_000))
            let sync = try await HeldSync(
                hasCompletedInitialPull: false, syncNow: { now.withLock { $0 } })
            device = sync.device
            await device.model.signOut()
            await sync.finish()
            now.withLock { $0 += 3600 }
            await device.model.signIn(with: .authorized(.fixture()))
        }

        @Test("初めての取得にかかった時間を、前の人が始めた時刻から数えないこと")
        func countsFromOwnStart() {
            #expect(device.analytics.captured.contains(.initialPullDuration(.seconds(0))))
        }
    }

    @MainActor
    struct HeldSync {
        static let previousPersons = SyncedWeightRecord(
            id: UUID(), weightKilograms: 60.5,
            measuredAt: Date(timeIntervalSince1970: 1_789_000_000),
            timeZone: RootModelDevice.tokyo, version: 1, imported: nil)

        let probe: FakeSyncServerProbe
        let appleCredentials = AppleCredentialCheckerMock.ok()
        let keychain = SessionKeychainMock.ok(token: FakeSyncServer.sessionToken)
        let device: RootModelDevice

        init(
            hasCompletedInitialPull: Bool = true, syncNow: (@Sendable () -> Date)? = nil
        ) async throws {
            let probe = FakeSyncServerProbe.holdingPulls(
                .init(records: [.weightRecord(Self.previousPersons)], startedOn: "2026-09-22"),
                clock: SteppingClock())
            let device = try RootModelDevice(
                probe: probe, accountId: "previous-account", appleCredentials: appleCredentials,
                keychain: keychain, hasCompletedInitialPull: hasCompletedInitialPull,
                syncNow: syncNow)
            self.probe = probe
            self.device = device
            opening = Task { await device.model.open() }
            await probe.pullArrivals.reaches(1)
        }

        func finish() async {
            probe.releasePulls()
            await opening.value
        }

        private let opening: Task<Void, Never>
    }
}
