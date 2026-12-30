import Foundation
import NuToriCore
import NuToriTestSupport
import Observation
import Synchronization
import Testing

@Suite("タイムラインに出す記録")
@MainActor
struct TimelineCacheTests {
    let cache = TimelineCache()

    @Suite("初回の取得を終えているとき")
    @MainActor
    struct AfterInitialPull {
        let cache = TimelineCache()
        let store: SyncBoxMock<RecordCacheMock>

        init() async throws {
            store = try .ok(state: .fixture(hasCompletedInitialPull: true))
            store.cache.goalCache.upsert(try .maintaining())
            await cache.refresh([], from: store)
        }

        @Test("最初に、どの種類が変わったかを言われなくても読むこと")
        func readsEveryKindFirst() {
            #expect(cache.records?.goals.count == 1)
            #expect(cache.records?.initialPull == .completed(startedDay: nil))
        }

        @Test("変わった種類を読み直すこと")
        func rereadsChangedKind() async {
            store.cache.goalCache.removeAll()
            await cache.refresh([.goal], from: store)

            #expect(cache.records?.goals.isEmpty == true)
        }

        @Test("変わったと言われていない種類は読み直さないこと")
        func leavesOtherKinds() async {
            store.cache.goalCache.removeAll()
            await cache.refresh([.weightRecord], from: store)

            #expect(cache.records?.goals.count == 1)
        }

        @Test("読み直しても中身が同じなら、画面に知らせないこと")
        func staysQuietWhenUnchanged() async {
            let notified = Mutex(false)
            withObservationTracking {
                _ = cache.records
            } onChange: {
                notified.withLock { $0 = true }
            }
            await cache.refresh([.goal], from: store)

            #expect(!notified.withLock { $0 })
        }

        @Test("あとで出すと言われた種類は、ほかの種類を読み直しても出さず、出すときに読むこと")
        func rereadsHeldKindLater() async {
            store.cache.goalCache.removeAll()
            cache.hold([.goal])
            await cache.refresh([.weightRecord], from: store)
            #expect(cache.records?.goals.count == 1)

            await cache.refreshHeld(from: store)
            #expect(cache.records?.goals.isEmpty == true)
        }

        @Test("全部消えたら、前の記録を残さないこと")
        func dropsRecordsAfterErasing() async throws {
            try await store.eraseAll()
            await cache.refresh([], from: store)

            #expect(cache.records?.goals.isEmpty == true)
            #expect(cache.records?.initialPull == .inProgress)
        }
    }

    @Test("初回の取得の途中で届いた種類も、取得を終えたときに読むこと")
    func readsKindsHeldDuringInitialPull() async throws {
        let store: SyncBoxMock<RecordCacheMock> = try .ok(
            state: .fixture(hasCompletedInitialPull: false))
        store.cache.goalCache.upsert(try .maintaining())
        await cache.refresh([.goal], from: store)
        #expect(cache.records?.initialPull == .inProgress)
        #expect(cache.records?.goals.isEmpty == true)

        try await store.apply(
            SyncBoxResult(syncState: .fixture(hasCompletedInitialPull: true)))
        await cache.refresh([], from: store)

        #expect(cache.records?.goals.count == 1)
    }

    @Suite("初回の取得の途中で、最近の日がそろったとき")
    @MainActor
    struct RecentDaysReady {
        let cache = TimelineCache()
        let store: SyncBoxMock<RecordCacheMock>

        init() async throws {
            store = try .ok(state: .fixture(completeFrom: "2026-09-29"))
            store.cache.goalCache.upsert(try .maintaining())
            await cache.refresh([], from: store)
        }

        @Test("取り終えるのを待たずに、記録とそろった日を出すこと")
        func readsRecords() {
            #expect(cache.records?.goals.count == 1)
            #expect(
                cache.records?.initialPull
                    == .recentDays(
                        completeFrom: CalendarDay(year: 2026, month: 9, day: 29), startedDay: nil))
        }

        @Test("読み直しているあいだに次のページが保存されても、そろった日を広げないこと")
        func keepsDaysWhenPageIsSavedWhileReading() async {
            let store = store
            let cache = cache
            let savingPage = YieldingSyncBoxMock(store) {
                await cache.hold([.meal])
                try await store.apply(
                    SyncBoxResult(syncState: .fixture(completeFrom: "2026-09-20")))
            }
            await cache.refresh([.weightRecord], from: savingPage)

            #expect(
                cache.records?.initialPull
                    == .recentDays(
                        completeFrom: CalendarDay(year: 2026, month: 9, day: 29), startedDay: nil))
        }

        @Test("あとで出す種類があるうちは、そろった日が増えても広げず、出すときに広げること")
        func widensOnlyWhenShowingHeld() async throws {
            cache.hold([.meal])
            try await store.apply(
                SyncBoxResult(syncState: .fixture(completeFrom: "2026-09-20")))
            await cache.refresh([.goal], from: store)
            let whileHeld = cache.records?.initialPull
            await cache.refreshHeld(from: store)

            #expect(
                whileHeld
                    == .recentDays(
                        completeFrom: CalendarDay(year: 2026, month: 9, day: 29), startedDay: nil))
            #expect(
                cache.records?.initialPull
                    == .recentDays(
                        completeFrom: CalendarDay(year: 2026, month: 9, day: 20), startedDay: nil))
        }
    }

    @Test("読めなかった種類を、次のときに読み直すこと")
    func retriesAfterFailure() async throws {
        let failing: SyncBoxMock<RecordCacheMock> = .error(
            CancellationError(), state: .fixture(hasCompletedInitialPull: true))
        await cache.refresh([.goal], from: failing)
        #expect(cache.records == nil)

        let store: SyncBoxMock<RecordCacheMock> = try .ok(
            state: .fixture(hasCompletedInitialPull: true))
        store.cache.goalCache.upsert(try .maintaining())
        await cache.refresh([], from: store)

        #expect(cache.records?.goals.count == 1)
    }

    @Test("同時に読み直しても、あとに保存した中身が残ること")
    func keepsLatestWhenConcurrent() async throws {
        let box: SyncBoxMock<RecordCacheMock> = try .ok(
            state: .fixture(hasCompletedInitialPull: true))
        let store = YieldingSyncBoxMock(box)
        async let first: Void = cache.refresh([.goal], from: store)
        box.cache.goalCache.upsert(try .maintaining())
        async let second: Void = cache.refresh([.goal], from: store)
        _ = await (first, second)

        #expect(cache.records?.goals.count == 1)
    }
}
