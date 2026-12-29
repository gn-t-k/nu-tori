import Foundation
import NuToriCore
import NuToriTestSupport
import Testing

@Suite("記録忘れの見張り")
struct RecordReminderWatchTests {
    struct SampleError: Error {}

    static func id(_ day: Int) -> UUID {
        Notice.id(of: .missedWeightRecord(targetDay: CalendarDay(year: 2026, month: 9, day: day)))
    }

    static func watch(
        store: any SyncBox & RecordCacheReading,
        center: RecordReminderCenterMock = .ok(),
        history: ReminderHistoryStoreMock = .ok(),
        now: String,
        errorReporting: ErrorReportingSessionMock = .ok()
    ) throws -> RecordReminderWatch {
        let tokyo = try #require(TimeZone(identifier: "Asia/Tokyo"))
        let now = try Date(now, strategy: .iso8601)
        return RecordReminderWatch(
            cache: store,
            center: center,
            history: history,
            timeZone: { tokyo },
            now: { now },
            errorReporting: errorReporting
        )
    }

    @Suite("知らせを出してよい出来事のとき")
    struct Issuing {
        @Suite("初回の取得を終え、今日の体重記録が無く、今日の通知の時刻を過ぎたとき")
        struct DueToday {
            let store: SyncBoxMock<RecordCacheMock>
            let center: RecordReminderCenterMock
            let watch: RecordReminderWatch

            init() throws {
                store = try .ok(state: .fixture(hasCompletedInitialPull: true))
                center = .ok()
                watch = try RecordReminderWatchTests.watch(
                    store: store, center: center, now: "2026-09-22T09:00:00+09:00")
            }

            @Test("今日の知らせを、通知の時刻に出したものとして作り、送り待ちに積んでからキャッシュに置くこと")
            func issuesTodayNotice() async throws {
                let enqueued = await watch.refresh(after: .reminderTapped)

                #expect(enqueued)
                #expect(store.entries.map(\.kind) == [.notice])
                #expect(
                    store.saves == [
                        .pending(added: 1, removed: 0), .cache(changes: 1, afterSequence: nil),
                    ])
                #expect(
                    store.cache.notices[RecordReminderWatchTests.id(22)]?.issuedAt
                        == (try Date("2026-09-22T08:00:00+09:00", strategy: .iso8601)))
            }

            @Test("時刻を過ぎた今日の通知は予約せず、明日から予約すること")
            func schedulesFromTomorrow() async {
                await watch.refresh(after: .reminderTapped)

                #expect(!center.scheduled.contains(RecordReminderWatchTests.id(22)))
                #expect(center.scheduled.contains(RecordReminderWatchTests.id(23)))
            }

            @Test("次に知らせを出すかを決める時刻として、明日の通知の時刻を返すこと")
            func returnsTomorrowNoticeTime() async throws {
                await watch.refresh(after: .reminderTapped)

                #expect(
                    await watch.nextNoticeTime()
                        == (try Date("2026-09-23T08:00:00+09:00", strategy: .iso8601)))
            }
        }

        @Suite("今日の知らせをもう出したとき")
        struct AlreadyIssued {
            let store: SyncBoxMock<RecordCacheMock>
            let watch: RecordReminderWatch

            init() async throws {
                store = try .ok(state: .fixture(hasCompletedInitialPull: true))
                watch = try RecordReminderWatchTests.watch(
                    store: store, now: "2026-09-22T09:00:00+09:00")
                await watch.refresh(after: .reminderTapped)
            }

            @Test("もう一度決めても、知らせを足さないこと")
            func issuesOnce() async {
                let enqueued = await watch.refresh(after: .synced)

                #expect(!enqueued)
                #expect(store.entries.map(\.kind) == [.notice])
            }
        }

        @Suite("知らせを出す時機で、読むあいだにほかの出来事が割り込めるとき")
        struct Overlapping {
            let store: SyncBoxMock<RecordCacheMock>
            let watch: RecordReminderWatch

            init() throws {
                store = try .ok(state: .fixture(hasCompletedInitialPull: true))
                watch = try RecordReminderWatchTests.watch(
                    store: YieldingSyncBoxMock(store), now: "2026-09-22T09:00:00+09:00")
            }

            @Test("出来事が重なっても、知らせの書き込みを1つだけ積むこと")
            func issuesOnce() async {
                async let weightRecorded = watch.refresh(after: .weightRecorded)
                async let syncStarting = watch.refresh(after: .syncStarting)
                async let synced = watch.refresh(after: .synced)
                _ = await (weightRecorded, syncStarting, synced)

                #expect(store.entries.map(\.kind) == [.notice])
            }
        }

        @Suite("初回の取得を終えていないとき")
        struct BeforeInitialPull {
            let store: SyncBoxMock<RecordCacheMock>
            let center: RecordReminderCenterMock
            let watch: RecordReminderWatch

            init() throws {
                store = try .ok(state: .fixture(hasCompletedInitialPull: false))
                center = .ok()
                watch = try RecordReminderWatchTests.watch(
                    store: store, center: center, now: "2026-09-22T09:00:00+09:00")
            }

            @Test("記録がそろっていないので、知らせを出さないこと")
            func issuesNothing() async {
                let enqueued = await watch.refresh(after: .reminderTapped)

                #expect(!enqueued)
                #expect(store.entries.isEmpty)
                #expect(store.cache.notices.isEmpty)
            }

            @Test("体重の通知をオフにしたかがまだ分からないので、通知は予約しないこと")
            func schedulesNothing() async {
                await watch.refresh(after: .reminderTapped)

                #expect(center.scheduled.isEmpty)
            }
        }

        @Suite("答えていない今日の知らせがあり、今日の体重記録が届いたとき")
        struct RecordedAfterNotice {
            let store: SyncBoxMock<RecordCacheMock>
            let watch: RecordReminderWatch

            init() async throws {
                store = try .ok(state: .fixture(hasCompletedInitialPull: true))
                watch = try RecordReminderWatchTests.watch(
                    store: store, now: "2026-09-22T09:00:00+09:00")
                await watch.refresh(after: .reminderTapped)
                store.cache.weightRecordCache.upsert(
                    try WeightRecord.imported(
                        72.4, at: "2026-09-22T08:50:00+09:00", in: "Asia/Tokyo"))
            }

            @Test("知らせを今の時刻とタイムゾーンで答えた形にし、答える書き込みを送り待ちに積むこと")
            func respondsToNotice() async throws {
                let enqueued = await watch.refresh(after: .synced)

                #expect(enqueued)
                #expect(store.entries.map(\.kind) == [.notice, .notice])
                #expect(
                    store.cache.notices[RecordReminderWatchTests.id(22)]?.response
                        == Notice.Response(
                            respondedAt: try Date("2026-09-22T09:00:00+09:00", strategy: .iso8601),
                            timeZone: try #require(TimeZone(identifier: "Asia/Tokyo"))))
            }
        }

        @Suite("今日の体重記録で、今日の知らせにもう答えたとき")
        struct AlreadyResponded {
            let store: SyncBoxMock<RecordCacheMock>
            let watch: RecordReminderWatch

            init() async throws {
                store = try .ok(state: .fixture(hasCompletedInitialPull: true))
                watch = try RecordReminderWatchTests.watch(
                    store: store, now: "2026-09-22T09:00:00+09:00")
                await watch.refresh(after: .reminderTapped)
                store.cache.weightRecordCache.upsert(
                    try WeightRecord.imported(
                        72.4, at: "2026-09-22T08:50:00+09:00", in: "Asia/Tokyo"))
                await watch.refresh(after: .synced)
            }

            @Test("もう一度決めても、答える書き込みを足さないこと")
            func respondsOnce() async {
                let enqueued = await watch.refresh(after: .synced)

                #expect(!enqueued)
                #expect(store.entries.map(\.kind) == [.notice, .notice])
            }
        }
    }

    @Suite("体重のシートを開くとき")
    struct WeightEntryOpening {
        @Suite("今日の通知の時刻を過ぎ、今日の体重記録も知らせも無いとき")
        struct DueToday {
            let store: SyncBoxMock<RecordCacheMock>
            let watch: RecordReminderWatch

            init() throws {
                store = try .ok(state: .fixture(hasCompletedInitialPull: true))
                watch = try RecordReminderWatchTests.watch(
                    store: store, now: "2026-09-22T09:00:00+09:00")
            }

            @Test("知らせを作らないこと")
            func issuesNothing() async {
                let enqueued = await watch.refresh(after: .weightEntryOpening)

                #expect(!enqueued)
                #expect(store.entries.isEmpty)
                #expect(store.cache.notices.isEmpty)
            }
        }

        @Suite("答えていない今日の知らせがあり、ヘルスケアから今日の体重記録を読み込んだとき")
        struct RecordedAfterNotice {
            let store: SyncBoxMock<RecordCacheMock>
            let watch: RecordReminderWatch

            init() async throws {
                store = try .ok(state: .fixture(hasCompletedInitialPull: true))
                watch = try RecordReminderWatchTests.watch(
                    store: store, now: "2026-09-22T09:00:00+09:00")
                await watch.refresh(after: .reminderTapped)
                store.cache.weightRecordCache.upsert(
                    try WeightRecord.imported(
                        72.4, at: "2026-09-22T08:50:00+09:00", in: "Asia/Tokyo"))
            }

            @Test("知らせを答えた形にし、答える書き込みを送り待ちに積むこと")
            func respondsToNotice() async {
                let enqueued = await watch.refresh(after: .weightEntryOpening)

                #expect(enqueued)
                #expect(store.entries.map(\.kind) == [.notice, .notice])
                #expect(store.cache.notices[RecordReminderWatchTests.id(22)]?.response != nil)
            }
        }
    }

    @Suite("時計が変わったときと、ヘルスケアから取り込んだとき")
    struct RescheduleOnly {
        @Suite("答えていない今日の知らせがあり、今日の体重記録が入ったとき")
        struct RecordedAfterNotice {
            let store: SyncBoxMock<RecordCacheMock>
            let watch: RecordReminderWatch

            init() async throws {
                store = try .ok(state: .fixture(hasCompletedInitialPull: true))
                watch = try RecordReminderWatchTests.watch(
                    store: store, now: "2026-09-22T09:00:00+09:00")
                await watch.refresh(after: .reminderTapped)
                store.cache.weightRecordCache.upsert(
                    try WeightRecord.imported(
                        72.4, at: "2026-09-22T08:50:00+09:00", in: "Asia/Tokyo"))
            }

            @Test("時計が変わっても、答える書き込みを積まないこと")
            func clockChangedDoesNotRespond() async {
                let enqueued = await watch.refresh(after: .clockChanged)

                #expect(!enqueued)
                #expect(store.entries.map(\.kind) == [.notice])
            }

            @Test("ヘルスケアから取り込んでも、答える書き込みを積まないこと")
            func healthImportedDoesNotRespond() async {
                let enqueued = await watch.refresh(after: .healthImported)

                #expect(!enqueued)
                #expect(store.entries.map(\.kind) == [.notice])
            }
        }
    }

    @Suite("通知を置き直すとき")
    struct Rescheduling {
        @Suite("許可していて、前に置いた予約が残り、明日の体重記録があるとき")
        struct Permitted {
            let center: RecordReminderCenterMock
            let watch: RecordReminderWatch

            init() throws {
                center = .ok(scheduled: [RecordReminderWatchTests.id(21)])
                watch = try RecordReminderWatchTests.watch(
                    store: SyncBoxMock<RecordCacheMock>.ok(
                        records: [
                            .manual(72.4, at: "2026-09-23T07:10:00+09:00", in: "Asia/Tokyo")
                        ],
                        state: .fixture(hasCompletedInitialPull: true)),
                    center: center, now: "2026-09-22T07:00:00+09:00")
            }

            @Test("前に置いた予約を外すこと")
            func removesPreviousReminders() async {
                await watch.refresh(after: .clockChanged)

                #expect(!center.scheduled.contains(RecordReminderWatchTests.id(21)))
            }

            @Test("今日から予約し、体重記録のある明日は予約しないこと")
            func schedulesThePlan() async {
                await watch.refresh(after: .clockChanged)

                #expect(center.scheduled.contains(RecordReminderWatchTests.id(22)))
                #expect(!center.scheduled.contains(RecordReminderWatchTests.id(23)))
                #expect(center.scheduled.contains(RecordReminderWatchTests.id(24)))
            }

            @Test("次に知らせを出すかを決める時刻として、今日の通知の時刻を返すこと")
            func returnsTodayNoticeTime() async throws {
                await watch.refresh(after: .clockChanged)

                #expect(
                    await watch.nextNoticeTime()
                        == (try Date("2026-09-22T08:00:00+09:00", strategy: .iso8601)))
            }
        }

        @Suite("通知センターに、体重記録のある日の通知と無い日の通知が残っているとき")
        struct DeliveredReminders {
            let center: RecordReminderCenterMock
            let watch: RecordReminderWatch

            init() throws {
                center = .ok(delivered: [
                    RecordReminderWatchTests.id(20), RecordReminderWatchTests.id(21),
                ])
                watch = try RecordReminderWatchTests.watch(
                    store: SyncBoxMock<RecordCacheMock>.ok(records: [
                        .manual(72.4, at: "2026-09-21T21:00:00+09:00", in: "Asia/Tokyo")
                    ]),
                    center: center, now: "2026-09-22T07:00:00+09:00")
            }

            @Test("体重記録のある日の通知だけを外すこと")
            func removesRecordedDays() async {
                await watch.refresh(after: .healthImported)

                #expect(center.delivered == [RecordReminderWatchTests.id(20)])
            }
        }

        @Suite("通知を許可していないとき")
        struct NotPermitted {
            let center: RecordReminderCenterMock
            let watch: RecordReminderWatch

            init() throws {
                center = .ok(
                    permission: .notPermitted, scheduled: [RecordReminderWatchTests.id(21)])
                watch = try RecordReminderWatchTests.watch(
                    store: SyncBoxMock<RecordCacheMock>.ok(), center: center,
                    now: "2026-09-22T07:00:00+09:00")
            }

            @Test("前に置いた予約を外し、何も予約しないこと")
            func schedulesNothing() async {
                await watch.refresh(after: .clockChanged)

                #expect(center.scheduled.isEmpty)
            }

            @Test("次に知らせを出すかを決める時刻は返すこと")
            func returnsNoticeTime() async {
                await watch.refresh(after: .clockChanged)

                #expect(await watch.nextNoticeTime() != nil)
            }
        }

        @Suite("予約に失敗したとき")
        struct ScheduleFails {
            let errorReporting: ErrorReportingSessionMock
            let history = ReminderHistoryStoreMock.ok()
            let watch: RecordReminderWatch

            init() throws {
                errorReporting = .ok()
                watch = try RecordReminderWatchTests.watch(
                    store: SyncBoxMock<RecordCacheMock>.ok(
                        state: .fixture(hasCompletedInitialPull: true)),
                    center: .error(SampleError()), history: history,
                    now: "2026-09-22T07:00:00+09:00",
                    errorReporting: errorReporting)
            }

            @Test("通知の予約の失敗として1回送ること")
            func reportsOnce() async {
                await watch.refresh(after: .clockChanged)

                #expect(errorReporting.reported == [.reminderSchedule])
            }

            @Test("予約できていない通知を、予約した覚えに残さないこと")
            func remembersNothing() async {
                await watch.refresh(after: .clockChanged)

                #expect(history.read() == .empty)
            }
        }
    }

    @Suite("キャッシュを読めないとき")
    struct CacheUnreadable {
        let center: RecordReminderCenterMock
        let errorReporting: ErrorReportingSessionMock
        let watch: RecordReminderWatch

        init() throws {
            center = .ok(scheduled: [RecordReminderWatchTests.id(21)])
            errorReporting = .ok()
            watch = try RecordReminderWatchTests.watch(
                store: SyncBoxMock<RecordCacheMock>.error(SampleError()), center: center,
                now: "2026-09-22T09:00:00+09:00",
                errorReporting: errorReporting)
        }

        @Test("積まず、次の時刻も返さないこと")
        func decidesNothing() async {
            let enqueued = await watch.refresh(after: .reminderTapped)

            #expect(!enqueued)
            #expect(await watch.nextNoticeTime() == nil)
        }

        @Test("キャッシュを読めなかった失敗として1回送ること")
        func reportsReadFailure() async {
            await watch.refresh(after: .reminderTapped)

            #expect(errorReporting.reported == [.cacheRead])
        }

        @Test("前に置いた予約を残すこと")
        func keepsPreviousReminders() async {
            await watch.refresh(after: .reminderTapped)

            #expect(center.scheduled == [RecordReminderWatchTests.id(21)])
        }
    }

    @Suite("サインアウトとアカウントの削除で外すとき")
    struct RemoveAll {
        let center: RecordReminderCenterMock
        let watch: RecordReminderWatch

        init() throws {
            center = .ok(
                scheduled: [RecordReminderWatchTests.id(23)],
                delivered: [RecordReminderWatchTests.id(21)])
            watch = try RecordReminderWatchTests.watch(
                store: SyncBoxMock<RecordCacheMock>.ok(), center: center,
                now: "2026-09-22T07:00:00+09:00")
        }

        @Test("予約した通知と、通知センターに残った通知を外すこと")
        func removesEverything() async {
            await watch.removeAll()

            #expect(center.scheduled.isEmpty)
            #expect(center.delivered.isEmpty)
        }

        @Suite("前に次の時刻を決めていたとき")
        struct AfterDecidingNoticeTime {
            let watch: RecordReminderWatch

            init() async throws {
                watch = try RecordReminderWatchTests.watch(
                    store: SyncBoxMock<RecordCacheMock>.ok(), now: "2026-09-22T07:00:00+09:00")
                await watch.refresh(after: .clockChanged)
                try #require(await watch.nextNoticeTime() != nil)
            }

            @Test("サインアウトしたあとに前の時刻で待たないよう、次の時刻を忘れること")
            func forgetsNoticeTime() async {
                await watch.removeAll()

                #expect(await watch.nextNoticeTime() == nil)
            }
        }
    }

    @Suite("初めて体重を記録したあとに許可を求めるとき")
    struct RequestPermission {
        @Suite("まだ求めておらず、許可したとき")
        struct NotYetRequested {
            let center: RecordReminderCenterMock
            let watch: RecordReminderWatch

            init() throws {
                center = .ok(permission: .notYetRequested, grantsPermission: true)
                watch = try RecordReminderWatchTests.watch(
                    store: SyncBoxMock<RecordCacheMock>.ok(
                        state: .fixture(hasCompletedInitialPull: true)),
                    center: center,
                    now: "2026-09-22T07:00:00+09:00")
            }

            @Test("許可したことを返すこと")
            func returnsGranted() async {
                let outcome = await watch.requestPermissionIfNotYetRequested()

                #expect(outcome == .granted)
            }

            @Test("予約し直すこと")
            func reschedules() async {
                await watch.requestPermissionIfNotYetRequested()

                #expect(center.scheduled.contains(RecordReminderWatchTests.id(22)))
            }
        }

        @Suite("前に許可しなかったとき")
        struct AlreadyDenied {
            let center: RecordReminderCenterMock
            let watch: RecordReminderWatch

            init() throws {
                center = .ok(permission: .notPermitted)
                watch = try RecordReminderWatchTests.watch(
                    store: SyncBoxMock<RecordCacheMock>.ok(), center: center,
                    now: "2026-09-22T07:00:00+09:00")
            }

            @Test("求めず、求めたことがあると返すこと")
            func doesNotAsk() async {
                let outcome = await watch.requestPermissionIfNotYetRequested()

                #expect(outcome == .alreadyRequested)
                #expect(center.permissionRequestCount == 0)
            }
        }

        @Suite("まだ求めておらず、許可を求められないとき")
        struct RequestFails {
            let errorReporting: ErrorReportingSessionMock
            let watch: RecordReminderWatch

            init() throws {
                errorReporting = .ok()
                watch = try RecordReminderWatchTests.watch(
                    store: SyncBoxMock<RecordCacheMock>.ok(),
                    center: .permissionRequestError(SampleError()),
                    now: "2026-09-22T07:00:00+09:00", errorReporting: errorReporting)
            }

            @Test("許可しなかったことを返すこと")
            func returnsNotGranted() async {
                let outcome = await watch.requestPermissionIfNotYetRequested()

                #expect(outcome == .notGranted)
            }

            @Test("通知の許可を求められなかった失敗として1回送ること")
            func reportsOnce() async {
                await watch.requestPermissionIfNotYetRequested()

                #expect(errorReporting.reported == [.notificationPermissionRequest])
            }
        }
    }

    @Suite("食事の時刻をまだ学べていない人が、朝7時に開いたとき")
    struct MealHabit {
        let center = RecordReminderCenterMock.ok()
        let history = ReminderHistoryStoreMock.ok()
        let store: SyncBoxMock<RecordCacheMock>
        let watch: RecordReminderWatch

        init() async throws {
            store = try .ok(state: .fixture(hasCompletedInitialPull: true))
            watch = try RecordReminderWatchTests.watch(
                store: store, center: center, history: history,
                now: "2026-09-22T07:00:00+09:00")
            await watch.noteAppOpened()
            await watch.refresh(after: .synced)
        }

        @Test("食事の通知を出す3日は体重の通知を重ねず、そのあとの日は体重の通知を予約すること")
        func oneNotificationPerMorning() {
            #expect(center.scheduledMealCount == 3)
            #expect(!center.scheduled.contains(RecordReminderWatchTests.id(24)))
            #expect(center.scheduled.contains(RecordReminderWatchTests.id(25)))
        }

        @Test("体重の知らせを出すかを決める時刻は、通知を譲っても変えないこと")
        func keepsNoticeTime() async throws {
            #expect(
                await watch.nextNoticeTime()
                    == (try Date("2026-09-22T08:00:00+09:00", strategy: .iso8601)))
        }

        @Test("届いたあとに開くと、最初に届いた時刻を返し、組み直しても変えないこと")
        func remembersFirstNotification() async throws {
            let first = try Date("2026-09-22T08:00:00+09:00", strategy: .iso8601)
            let later = try RecordReminderWatchTests.watch(
                store: store, center: center, history: history,
                now: "2026-09-22T12:00:00+09:00")

            #expect(await later.noteAppOpened().meals.firstNotifiedAt == first)

            await later.refresh(after: .synced)

            #expect(await later.noteAppOpened().meals.firstNotifiedAt == first)
        }

        @Test("8時の通知が届いたあとに組み直しても、その日の体重の通知を戻さないこと")
        func keepsWeightSuppressedAfterFiring() async throws {
            store.cache.usualWeighingTimeCache.write(
                UsualWeighingTime(id: UUID(), minuteOfDay: 21 * 60))
            let later = try RecordReminderWatchTests.watch(
                store: store, center: center, history: history,
                now: "2026-09-22T09:00:00+09:00")

            await later.refresh(after: .healthImported)

            #expect(!center.scheduled.contains(RecordReminderWatchTests.id(22)))
        }

        @Test("8時を過ぎて初めて開いた日は、食事の通知が届いていないので、体重の通知を予約すること")
        func schedulesWeightWhenHabitNeverFired() async throws {
            store.cache.usualWeighingTimeCache.write(
                UsualWeighingTime(id: UUID(), minuteOfDay: 21 * 60))
            let opened = try RecordReminderWatchTests.watch(
                store: store, center: center, now: "2026-09-22T09:00:00+09:00")
            await opened.noteAppOpened()

            await opened.refresh(after: .synced)

            #expect(center.scheduled.contains(RecordReminderWatchTests.id(22)))
        }

        @Test("届く前に通知の許可を切っていたら、届いたことにしないこと")
        func ignoresFireWithoutPermission() async throws {
            let later = try RecordReminderWatchTests.watch(
                store: store, center: .ok(permission: .notPermitted), history: history,
                now: "2026-09-22T09:00:00+09:00")

            #expect(await later.noteAppOpened().meals.firstNotifiedAt == nil)
        }

        @Test("サインアウトで片付けると、食事の通知も、届いた覚えも残さないこと")
        func forgetsOnRemoval() async {
            await watch.removeAll()

            #expect(center.scheduled.isEmpty)
            #expect(history.read() == .empty)
        }
    }

    @Suite("食事の通知をオフにしている人が、朝7時に開いたとき")
    struct WeightOnly {
        let center = RecordReminderCenterMock.ok()
        let history = ReminderHistoryStoreMock.ok()
        let store: SyncBoxMock<RecordCacheMock>

        init() async throws {
            store = try .ok(
                accountSettings: .fixture(sendsUsageData: true, remindsMeals: false),
                state: .fixture(hasCompletedInitialPull: true))
            await (try openedWatch(at: "2026-09-22T07:00:00+09:00")).refresh(after: .synced)
        }

        private func openedWatch(at now: String) throws -> RecordReminderWatch {
            try RecordReminderWatchTests.watch(
                store: store, center: center, history: history, now: now)
        }

        @Test("体重の通知が届いたあとに開くと、体重だけに、最初に届いた時刻を返すこと")
        func remembersFirstNotification() async throws {
            let opened = await (try openedWatch(at: "2026-09-23T12:00:00+09:00")).noteAppOpened()

            #expect(
                opened.weight.firstNotifiedAt
                    == (try Date("2026-09-22T08:00:00+09:00", strategy: .iso8601)))
            #expect(opened.meals.firstNotifiedAt == nil)
        }

        @Test("届く前に今日の体重を記録すると、届いたことにしないこと")
        func ignoresCancelledReminder() async throws {
            store.cache.weightRecordCache.upsert(
                try WeightRecord.imported(
                    72.4, at: "2026-09-22T07:10:00+09:00", in: "Asia/Tokyo"))
            await (try openedWatch(at: "2026-09-22T07:20:00+09:00")).refresh(after: .weightRecorded)

            let opened = await (try openedWatch(at: "2026-09-22T12:00:00+09:00")).noteAppOpened()

            #expect(opened.weight.firstNotifiedAt == nil)
        }
    }

    @Suite("体重の通知をオフにしている人の、今日の通知の時刻を過ぎたとき")
    struct WeightTurnedOff {
        let center = RecordReminderCenterMock.ok()
        let store: SyncBoxMock<RecordCacheMock>
        let watch: RecordReminderWatch

        init() async throws {
            store = try .ok(
                accountSettings: .fixture(sendsUsageData: true, remindsWeight: false),
                state: .fixture(hasCompletedInitialPull: true))
            watch = try RecordReminderWatchTests.watch(
                store: store, center: center, now: "2026-09-22T09:00:00+09:00")
            await watch.noteAppOpened()
            await watch.refresh(after: .synced)
        }

        @Test("体重の通知は1つも予約せず、食事の通知は残すこと")
        func schedulesMealsOnly() {
            #expect(center.scheduledMealCount > 0)
            #expect(center.scheduled.count == center.scheduledMealCount)
        }

        @Test("タイムラインの体重の知らせは、変わらず出すこと")
        func keepsTimelineNotice() async throws {
            #expect(store.cache.notices[RecordReminderWatchTests.id(22)] != nil)
            #expect(
                await watch.nextNoticeTime()
                    == (try Date("2026-09-23T08:00:00+09:00", strategy: .iso8601)))
        }
    }

    @Suite("初回の取得を終えていない人が開いたとき")
    struct MealsNotPulledYet {
        @Test("食事の記録がそろっていないので、食事の通知を予約しないこと")
        func schedulesNoMeals() async throws {
            let center = RecordReminderCenterMock.ok()
            let watch = try RecordReminderWatchTests.watch(
                store: try SyncBoxMock<RecordCacheMock>.ok(
                    state: .fixture(hasCompletedInitialPull: false)),
                center: center, now: "2026-09-22T07:00:00+09:00")
            await watch.noteAppOpened()

            await watch.refresh(after: .synced)

            #expect(center.scheduledMealCount == 0)
        }
    }
}
