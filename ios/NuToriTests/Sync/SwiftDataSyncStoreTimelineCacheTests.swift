import Foundation
import NuToriCore
import Testing

@testable import NuTori

@Suite("記録の置き場に保存したあとの、タイムラインに出す記録")
@MainActor
struct SwiftDataSyncStoreTimelineCacheTests {
    let store: SwiftDataSyncStore
    let record: WeightRecord

    init() async throws {
        store = try SwiftDataSyncStore(inMemory: true)
        record = WeightRecord(
            id: UUID(), kilograms: 70, instant: Date(timeIntervalSince1970: 1_700_000_000),
            timeZone: try #require(TimeZone(identifier: "Asia/Tokyo")),
            inputSource: .manual, version: 1)
        try await store.apply(
            SyncBoxResult(
                syncState: SyncState(
                    afterSequence: 1, hasCompletedInitialPull: true,
                    readableKinds: [.weightRecord], startedOn: nil, awaitedHistory: nil,
                    completeFrom: nil)))
        try await store.save(
            record,
            enqueuing: PendingWeightRecordWrite(
                writeId: UUID(), enqueuedAt: record.instant, write: .createWeightRecord(record)))
    }

    @Test("保存を終えたときには、保存した記録が入っていること")
    func holdsSavedRecord() {
        #expect(store.timelineCache.records?.weightRecords == [record])
    }

    @Test("全部消したら、残らないこと")
    func dropsErasedRecords() async throws {
        try await store.eraseAll()

        #expect(store.timelineCache.records?.weightRecords.isEmpty == true)
        #expect(store.timelineCache.records?.initialPull == .inProgress)
    }
}
