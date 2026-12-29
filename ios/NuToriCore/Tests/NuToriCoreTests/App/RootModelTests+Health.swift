import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension RootModelTests {
    @MainActor
    @Suite("体重の入力を開くとき")
    struct WeightEntryHealth {
        @Test("初めてなら、ヘルスケアの許可を求めて最新の値を読んでから開くこと")
        func requestsAndReadsOnFirstEntry() async throws {
            let healthStore = HealthStoreMock.ok(
                requestStatus: .notYetRequested, completesRequest: true)
            let device = try RootModelDevice(healthStore: healthStore)

            await device.model.prepareWeightEntry()

            #expect(healthStore.authorizationRequests == 1)
            #expect(healthStore.readRequests.count == 1)
        }
    }

    @MainActor
    @Suite("ヘルスケアが返事をしないとき")
    struct HealthUnresponsive {
        @Test("開くと、サーバーの体重記録をキャッシュに入れること", .timeLimit(.minutes(1)))
        func pullsServerRecords() async throws {
            let serverRecord = SyncedWeightRecord(
                id: UUID(), weightKilograms: 72.6,
                measuredAt: try Date("2026-09-21T07:00:00+09:00", strategy: .iso8601),
                timeZone: RootModelDevice.tokyo, version: 1, imported: nil)
            let device = try RootModelDevice(
                scenario: .init(records: [.weightRecord(serverRecord)], startedOn: "2026-09-22"),
                healthStore: .unresponsive())

            await device.model.open()

            #expect(device.store.records[serverRecord.id]?.kilograms == 72.6)
        }

        @Test("前にヘルスケアから読めていれば、体重の入力を開けること", .timeLimit(.minutes(1)))
        func preparesWeightEntryAfterEarlierRead() async throws {
            let device = try RootModelDevice(
                healthStore: .unresponsive(),
                healthState: HealthSyncState(
                    anchor: HealthAnchor(data: Data("anchor-1".utf8)),
                    hasWrittenCachedManualRecords: true))

            await device.model.prepareWeightEntry()
        }

        @Test("記録した体重を、サーバーに送ること", .timeLimit(.minutes(1)))
        func sendsRecordedWeight() async throws {
            let device = try RootModelDevice(healthStore: .unresponsive())

            let outcome = await device.model.perform(
                .saveWeight(
                    .create(
                        kilograms: 72.4,
                        instant: try Date("2026-09-22T07:00:00+09:00", strategy: .iso8601),
                        timeZone: RootModelDevice.tokyo)))
            await device.model.open()

            #expect(outcome == .written(recordCount: 1))
            #expect(device.store.records.values.map(\.kilograms) == [72.4])
            #expect(device.store.pendingWeightRecords.isEmpty)
        }

        @Test("記録忘れの通知を押すと、その知らせへ着くこと", .timeLimit(.minutes(1)))
        func landsOnReminderNotice() async throws {
            let notice = try Notice.missedWeightRecord(issuedAt: "2026-09-21T08:00:00+09:00")
            let device = try RootModelDevice(healthStore: .unresponsive()) { cache in
                cache.noticeCache.upsert(notice)
            }
            await device.model.open()

            await device.model.openFromReminder(.missedWeight(noticeId: notice.id))

            #expect(device.model.reminderLanding == .notice(id: notice.id))
        }
    }
}
