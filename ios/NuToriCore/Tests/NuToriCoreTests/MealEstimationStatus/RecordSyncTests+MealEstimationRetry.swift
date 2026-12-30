import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension RecordSyncTests {
    @Suite("推定できなかった食事の推定をやり直したとき")
    struct MealEstimationRetry {
        static let mealId = UUID(uuidString: "00000000-0000-4000-8000-0000000000f1")!

        static func device(
            status: SyncedMealEstimationStatus.Status = .failedRetryable(notBefore: nil),
            connection: FakeSyncServer.Connection = .online,
            maximumRetries: Int = 3
        ) async throws -> RecordSyncDevice {
            let eatenAt = try Date("2026-09-21T12:00:00+09:00", strategy: .iso8601)
            let records: [SyncChange] = [
                .meal(
                    SyncedMeal(
                        id: mealId, eatenAt: eatenAt, eatenUtcOffsetSeconds: 32_400,
                        sentAt: eatenAt,
                        sentTimeZone: try #require(TimeZone(identifier: "Asia/Tokyo")),
                        entryMethod: .captured(sentTextId: nil), photoIds: [UUID()])),
                .mealEstimationStatus(.init(mealId: mealId, status: status)),
            ]
            let clock = SteppingClock()
            let device = try RecordSyncDevice(
                clock: clock,
                server: .passing(
                    .init(
                        records: records, startedOn: RecordSyncDevice.startedOn,
                        connection: connection, maximumMealEstimationRetries: maximumRetries),
                    clock: clock),
                goals: [try .maintaining()])
            if case .offline = connection {
                try await device.store.apply(SyncBoxResult(changes: records))
            } else {
                _ = try await device.recordSync.sync()
            }
            return device
        }

        static func retry(on device: RecordSyncDevice) async throws -> UserEdit.Outcome {
            let meal = try #require(device.store.cache.meals[mealId])
            let card = MealCard(
                meal: meal, status: .failedRetryable(notBefore: nil), recordedOnThisDevice: true)
            return try await device.recordSync.perform(.retryMealEstimation(card), in: .gmt)
        }

        static func status(on device: RecordSyncDevice) -> MealEstimationStatus? {
            device.store.cache.estimationStatuses[mealId]
        }

        @Test("電波が無くても、その場で推定し直し中になり、書き込みが送り待ちに残ること")
        func showsRetryingBeforeSending() async throws {
            let device = try await Self.device(connection: .offline)

            let outcome = try await Self.retry(on: device)

            let entries = try await device.store.pendingEntries()
            #expect(outcome == .written(recordCount: 1))
            #expect(Self.status(on: device) == .retrying)
            #expect(
                try entries.map { try PendingMealWrite(entry: $0).write }
                    == [.retryEstimation(mealId: Self.mealId)])
        }

        @Test("続けて2回押しても、書き込みは1つだけにすること")
        func writesOnceForDoubleTap() async throws {
            let device = try await Self.device(connection: .offline)

            async let first = Self.retry(on: device)
            async let second = Self.retry(on: device)
            let together = try await [first, second]
            let later = try await Self.retry(on: device)

            #expect(together.filter { $0 == .written(recordCount: 1) }.count == 1)
            #expect(later == .unwritten)
            #expect(try await device.store.pendingEntries().count == 1)
        }

        @Test("送ったあと3秒おきに取りに行き、推定できたに変えること", .timeLimit(.minutes(1)))
        func followsUntilEstimated() async throws {
            let device = try await Self.device()

            _ = try await Self.retry(on: device)
            await device.reflection.finishedSyncs.reaches(2)
            let afterSending = Self.status(on: device)
            await device.advance(by: .seconds(3), untilFinishedSyncs: 3)

            #expect(afterSending == .retrying)
            #expect(Self.status(on: device) == .estimated)
            #expect(try await device.store.pendingEntries().isEmpty)
        }

        @Test("押しすぎで断られたら、推定できなかった状態に戻し、行を出さないこと", .timeLimit(.minutes(1)))
        func returnsToFailedWhenRetriedTooOften() async throws {
            let device = try await Self.device(maximumRetries: 0)

            _ = try await Self.retry(on: device)
            await device.reflection.finishedSyncs.reaches(2)

            #expect(Self.status(on: device) == .failedRetryable(notBefore: nil))
            #expect(device.reflection.rejectedWrites.isEmpty)
        }

        @Test("またやり直せる時刻の前は書き込まず、その時刻になったら書き込むこと")
        func waitsUntilRetryable() async throws {
            let now = try Date("2026-09-22T07:00:00+09:00", strategy: .iso8601)
            let early = try await Self.device(
                status: .failedRetryable(notBefore: now.addingTimeInterval(1)),
                connection: .offline)
            let onTime = try await Self.device(
                status: .failedRetryable(notBefore: now), connection: .offline)

            #expect(try await Self.retry(on: early) == .unwritten)
            #expect(try await Self.retry(on: onTime) == .written(recordCount: 1))
        }
    }

    @Suite("やり直せるかを読まない前の版で、推定できなかった食事を受け取っていて、更新したとき")
    struct MealEstimationFailedBeforeUpdate {
        @Test("はじめから取り直し、やり直せる状態にすること。次の同期では取り直さないこと")
        func becomesRetryable() async throws {
            let mealId = MealEstimationRetry.mealId
            let device = try await MealEstimationRetry.device()
            let saved = try #require(device.store.state)
            device.store.cache.write(.failed, forMealId: mealId)
            try await device.store.apply(
                SyncBoxResult(
                    syncState: SyncState(
                        afterSequence: saved.afterSequence, hasCompletedInitialPull: true,
                        readableKinds: saved.readableKinds, startedOn: saved.startedOn,
                        readingVersion: 0, awaitedHistory: nil, completeFrom: nil)))

            _ = try await device.recordSync.sync()
            let afterUpdate = MealEstimationRetry.status(on: device)
            device.store.cache.write(.failed, forMealId: mealId)
            _ = try await device.recordSync.sync()

            #expect(afterUpdate == .failedRetryable(notBefore: nil))
            #expect(MealEstimationRetry.status(on: device) == .failed)
        }
    }

    @Suite("サーバーに無い食事の推定をやり直したとき")
    struct MealEstimationRetryOfMissingMeal {
        @Test("食事と推定の状態を外し、記録できなかったと出すこと")
        func removesMealAndStatus() async throws {
            let mealId = MealEstimationRetry.mealId
            let store = try SyncBoxMock<RecordCacheMock>.ok()
            let meal = try Meal.fixture(
                eatenAt: "2026-09-24T12:10:00+09:00", sentAt: "2026-09-24T12:10:00+09:00")
            store.cache.upsert(
                Meal(
                    id: mealId, eatenAt: meal.eatenAt,
                    eatenUtcOffsetSeconds: meal.eatenUtcOffsetSeconds, sentAt: meal.sentAt,
                    sentTimeZone: meal.sentTimeZone, entry: meal.entry, photoIds: meal.photoIds))
            store.cache.write(.failedRetryable(notBefore: nil), forMealId: mealId)
            let engine = SyncEngine.fixture(
                store: store,
                transport: .sync(
                    rejectedWriteIndexes: [0], currents: [0: .absent],
                    rejectionReasons: [0: "record_not_found"]))
            let card = MealCard(
                meal: try #require(store.cache.meals[mealId]),
                status: .failedRetryable(notBefore: nil),
                recordedOnThisDevice: true)
            _ = try await engine.apply(.retryMealEstimation(card), in: .gmt)

            var lines = RejectedLines()
            lines.add(try await engine.sync().rejectedWrites)

            #expect(store.cache.meals.isEmpty)
            #expect(store.cache.estimationStatuses.isEmpty)
            #expect(
                lines.lines.compactMap(\.mealLine).map(\.text) == ["12:10 の食事は、記録できませんでした。"])
        }
    }
}
