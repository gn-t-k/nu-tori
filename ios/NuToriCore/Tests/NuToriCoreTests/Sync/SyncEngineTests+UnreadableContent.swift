import Foundation
import HTTPTypes
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension SyncEngineTests {
    @Suite("この版が中身を読めない送り待ちがあるとき")
    struct UnreadableContent {
        let store: SyncBoxMock<RecordCacheMock>
        let transport: ClientTransportMock
        let engine: SyncEngine
        let earlier: PendingWeightRecordWrite
        let unreadable: PendingEntry
        let sameRecord: PendingEntry
        let child: PendingEntry
        let grandchild: PendingEntry
        let later: PendingWeightRecordWrite

        init() throws {
            let mealId = UUID()
            let dishId = UUID()
            earlier = .creating(
                try .manual(72.4, at: "2026-09-24T07:12:00+09:00", in: "Asia/Tokyo"),
                ageSeconds: 50)
            unreadable = PendingEntry(
                writeId: UUID(), enqueuedAt: SyncEngine.fixtureNow.addingTimeInterval(-40),
                kind: .meal,
                content: Data(
                    #"{"createFromNewerBuild":{"_0":{"id":"\#(mealId.uuidString)"}}}"#.utf8))
            sameRecord = try PendingMealWrite(
                enqueuedAt: SyncEngine.fixtureNow.addingTimeInterval(-30),
                write: .update(mealId: mealId, eatenAt: SyncEngine.fixtureNow)
            ).entry()
            child = try PendingDishWrite(
                enqueuedAt: SyncEngine.fixtureNow.addingTimeInterval(-20),
                write: .create(NewDish(id: dishId, mealId: mealId, name: "味噌汁", positionInMeal: 0))
            ).entry()
            grandchild = try PendingDishWrite(
                enqueuedAt: SyncEngine.fixtureNow.addingTimeInterval(-15),
                write: .delete(dishId: dishId)
            ).entry()
            later = .creating(
                try .manual(72.0, at: "2026-09-25T07:12:00+09:00", in: "Asia/Tokyo"),
                ageSeconds: 10)
            store = try .ok(
                records: [earlier.write.createdRecord, later.write.createdRecord],
                pendingWeightRecordWrites: [earlier, later],
                pendingEntries: [unreadable, sameRecord, child, grandchild])
            transport = .sync()
            engine = .fixture(store: store, transport: transport)
        }

        @Test("読めない書き込みより前の書き込みだけを送ること")
        func sendsWritesBeforeUnreadable() async throws {
            _ = try await engine.sync()

            let bodies = try transport.pushBodies
            #expect(bodies.map { $0.writes.map(\.writeId) } == [[earlier.writeId]])
            #expect(bodies.map(\.isFinalBatch) == [true])
        }

        @Test("送らなかった書き込みを、新しい版が送れるよう、送り待ちに残すこと")
        func keepsHeldWritesPending() async throws {
            _ = try await engine.sync()

            #expect(
                Set(store.entries.map(\.writeId)) == [
                    unreadable.writeId, sameRecord.writeId, child.writeId, grandchild.writeId,
                    later.writeId,
                ])
        }

        @Test("止まらずに取りに行き、同期を終えること")
        func pullsAndFinishes() async throws {
            let result = try await engine.sync()

            #expect(transport.requests.map(\.request.method) == [.post, .get, .get])
            #expect(result == SyncResult(rejectedWrites: [], ending: .finished))
        }
    }
}

extension WeightRecordWrite {
    fileprivate var createdRecord: WeightRecord {
        switch self {
        case .createWeightRecord(let record), .correctWeightRecord(let record):
            record
        case .sourceDeletedWeightRecord:
            preconditionFailure("体重記録を作る書き込みではない")
        }
    }
}
