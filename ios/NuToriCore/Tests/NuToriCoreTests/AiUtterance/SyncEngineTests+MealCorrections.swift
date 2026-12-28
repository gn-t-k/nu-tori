import Foundation
import HTTPTypes
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension SyncEngineTests {
    @Suite("返事と一緒に当たった食事の直しを、元に戻す")
    struct UndoMealCorrections {
        static let reply = SyncedAiUtterance(
            id: UUID(uuidString: "00000000-0000-4000-8000-0000000000a1")!, body: "直しました。",
            sentTextId: UUID(uuidString: "00000000-0000-4000-8000-0000000000b1")!,
            mealIds: [DishWrites.mealId],
            mealCorrections: [
                MealCorrection(
                    mealId: DishWrites.mealId, dishId: DishWrites.dishId, name: "親子丼",
                    change: .dishQuantity(.init(unit: "杯", from: 0.5, to: 1)))
            ], mealCorrectionsUndo: .available)

        let store: SyncBoxMock<RecordCacheMock>

        init() async throws {
            store = try await DishWrites.seededStore()
        }

        private func receiveReply(_ undo: MealCorrectionsUndo) async throws {
            try await store.apply(
                SyncBoxResult(changes: [.aiUtterance(Self.reply.replacing(undo))]))
        }

        private func undo(on engine: SyncEngine) async throws -> UserEdit.Outcome {
            try await engine.apply(.undoMealCorrections(aiUtteranceId: Self.reply.id), in: .gmt)
        }

        private var shownUndo: MealCorrectionsUndo? {
            store.cache.aiUtterances[Self.reply.id]?.mealCorrectionsUndo
        }

        @Test("元に戻す書き込みだけを送り、返事はその場で元に戻したものにし、料理と材料は届くまで変えないこと")
        func sendsUndoOnly() async throws {
            try await receiveReply(.available)
            let dishes = store.cache.dishes
            let ingredients = store.cache.ingredients
            let transport = ClientTransportMock.sync()
            let engine = SyncEngine.fixture(store: store, transport: transport)

            #expect(try await undo(on: engine) == .written(recordCount: 1))

            #expect(shownUndo == .undone)
            #expect(store.cache.dishes == dishes)
            #expect(store.cache.ingredients == ingredients)
            _ = try await engine.sync()
            let writes = try #require(try transport.pushBodies.first).writes
            #expect(
                writes == [
                    .undoMealCorrections(
                        writeId: try #require(writes.first).writeId, aiUtteranceId: Self.reply.id)
                ])
        }

        @Test("電波が無くて送れない同期のあとも、元に戻した返事のままにし、書き込みを残すこと")
        func keepsUndoneWhileUnsent() async throws {
            try await receiveReply(.available)
            let engine = SyncEngine.fixture(
                store: store,
                transport: .sync(
                    pushStatus: .tooManyRequests, pullPages: [try Self.page(undo: "available")]))
            _ = try await undo(on: engine)

            _ = try await engine.sync()

            #expect(shownUndo == .undone)
            #expect(store.entries.map(\.kind) == [.aiUtterance])
        }

        @Test("サーバーが戻せなかったら、元に戻せない返事になること")
        func showsServerRefusal() async throws {
            try await receiveReply(.available)
            let engine = SyncEngine.fixture(
                store: store, transport: .sync(pullPages: [try Self.page(undo: "unavailable")]))
            _ = try await undo(on: engine)

            _ = try await engine.sync()

            #expect(shownUndo == .unavailable)
            #expect(store.entries.isEmpty)
        }

        @Test("続けて2度元に戻しても、1度しか書かないこと")
        func undoesOnce() async throws {
            try await receiveReply(.available)
            let engine = SyncEngine.fixture(store: store, transport: .sync())
            _ = try await undo(on: engine)

            #expect(try await undo(on: engine) == .unwritten)

            #expect(store.entries.count == 1)
        }

        @Test("元に戻せない返事なら、何も書かないこと")
        func writesNothingWhenUnavailable() async throws {
            try await receiveReply(.unavailable)

            #expect(
                try await undo(on: .fixture(store: store, transport: .sync())) == .unwritten)

            #expect(shownUndo == .unavailable)
            #expect(store.entries.isEmpty)
        }

        @Test("返事が無ければ、無い記録のエラーを投げること")
        func throwsForUnknownReply() async throws {
            await #expect(throws: SyncEngine.UnknownRecordError(recordId: Self.reply.id)) {
                try await undo(on: .fixture(store: store, transport: .sync()))
            }
        }

        private static func page(undo: String) throws -> String {
            """
            {"changes":[
              {"sequence":9,"kind":"ai_utterance","recordId":"\(reply.id.canonicalString)",
               "record":{"id":"\(reply.id.canonicalString)","body":"直しました。",
                 "sentTextId":"\(reply.sentTextId.canonicalString)","mealIds":[],
                 "mealCorrections":[],"mealCorrectionsUndo":"\(undo)"}}
            ],"hasMore":false,"nextAfterSequence":9,"startedOn":"2026-09-29"}
            """
        }
    }
}

extension SyncedAiUtterance {
    fileprivate func replacing(_ undo: MealCorrectionsUndo) -> SyncedAiUtterance {
        SyncedAiUtterance(
            id: id, body: body, sentTextId: sentTextId, mealIds: mealIds,
            mealCorrections: mealCorrections, mealCorrectionsUndo: undo)
    }
}
