import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension SyncEngineTests {
    @Suite("主食の量に答える")
    struct AnswerAmountQuestion {
        static func store(answer: AmountQuestion.Answer?) async throws
            -> SyncBoxMock<RecordCacheMock>
        {
            let store = try await DishWrites.seededStore()
            store.cache.amountQuestionCache.upsert(question(answer: answer))
            return store
        }

        static func question(answer: AmountQuestion.Answer?) -> AmountQuestion {
            AmountQuestion(
                mealId: DishWrites.mealId, ingredientId: DishWrites.riceId, subject: "ご飯",
                estimatedGrams: 200,
                choices: [.init(label: "ふつう", grams: 200), .init(label: "大盛り", grams: 300)],
                answer: answer)
        }

        @Suite("まだ答えていない質問に、つながらないときに答えたとき")
        struct Offline {
            let store: SyncBoxMock<RecordCacheMock>
            let engine: SyncEngine
            let question = AnswerAmountQuestion.question(answer: nil)

            init() async throws {
                store = try await AnswerAmountQuestion.store(answer: nil)
                engine = .fixture(
                    store: store, transport: .error(URLError(.notConnectedToInternet)))
            }

            @Test("材料の量を直す書き込みと答える書き込みを、この順に、1度に送り待ちへ入れること")
            func enqueuesBothAtOnce() async throws {
                let outcome = try await engine.apply(
                    .answerAmountQuestion(question, grams: 300), in: .gmt)

                #expect(outcome == .written(recordCount: 1))
                #expect(store.entries.map(\.kind) == [.ingredient, .amountQuestion])
                #expect(store.saves.contains(.pending(added: 2, removed: 0)))
                #expect(
                    try PendingAmountQuestionWrite(entry: #require(store.entries.last)).write
                        == .answer(mealId: DishWrites.mealId, grams: 300))
            }

            @Test("その場で、材料の量と答えをキャッシュに当てること")
            func appliesToCacheAtOnce() async throws {
                _ = try await engine.apply(.answerAmountQuestion(question, grams: 300), in: .gmt)

                let rice = try DishWrites.rice(in: store)
                #expect(rice.quantity == 300)
                #expect(rice.quantitySource == .corrected)
                #expect(
                    store.cache.amountQuestionCache.all() == [
                        AnswerAmountQuestion.question(
                            answer: .init(grams: 300, rememberedNoteId: nil))
                    ])
            }

            @Test("見積もりと同じ量を選んでも、答える書き込みだけを送り待ちに入れること")
            func answersWithEstimate() async throws {
                let outcome = try await engine.apply(
                    .answerAmountQuestion(question, grams: 200), in: .gmt)

                #expect(outcome == .written(recordCount: 1))
                #expect(store.entries.map(\.kind) == [.amountQuestion])
                #expect(try DishWrites.rice(in: store).quantitySource == .estimated)
                #expect(
                    store.cache.amountQuestionCache.all().first?.answer
                        == .init(grams: 200, rememberedNoteId: nil))
            }

            @Test("合で数えたご飯に見積もりと同じ g を選んでも、材料の量を直さないこと")
            func answersWithEstimateInAnotherUnit() async throws {
                store.cache.upsert(
                    Ingredient.fixture(
                        id: DishWrites.riceId, dishId: DishWrites.dishId, name: "ご飯",
                        quantity: 0.9, unit: "合", edibleGramsPerUnit: 120 / 0.9))

                _ = try await engine.apply(.answerAmountQuestion(question, grams: 120), in: .gmt)

                #expect(store.entries.map(\.kind) == [.amountQuestion])
                #expect(try DishWrites.rice(in: store).quantitySource == .estimated)
            }

            @Test("受け付けない量なら、何も書かないこと")
            func ignoresOutOfRange() async throws {
                let outcome = try await engine.apply(
                    .answerAmountQuestion(question, grams: 0), in: .gmt)

                #expect(outcome == .unwritten)
                #expect(store.entries.isEmpty)
            }
        }

        @Suite("つながるときに答えたとき")
        struct Online {
            let store: SyncBoxMock<RecordCacheMock>
            let transport: ClientTransportMock
            let engine: SyncEngine

            init() async throws {
                store = try await AnswerAmountQuestion.store(answer: nil)
                transport = .sync()
                engine = .fixture(store: store, transport: transport)
            }

            @Test("材料の量を直す書き込みを先に、答える書き込みを後に送ること")
            func sendsInOrder() async throws {
                _ = try await engine.apply(
                    .answerAmountQuestion(
                        AnswerAmountQuestion.question(answer: nil), grams: 300), in: .gmt)
                _ = try await engine.sync()

                let writes = try transport.pushBodies.flatMap(\.writes)
                try #require(writes.count == 2)
                #expect(
                    writes == [
                        .updateIngredient(
                            writeId: writes[0].writeId, ingredientId: DishWrites.riceId,
                            quantity: 300),
                        .answerAmountQuestion(
                            writeId: writes[1].writeId, mealId: DishWrites.mealId, grams: 300),
                    ])
            }
        }

        @Suite("単位が杯の材料のとき")
        struct CountedInBowls {
            let store: SyncBoxMock<RecordCacheMock>
            let engine: SyncEngine

            init() async throws {
                store = try await AnswerAmountQuestion.store(answer: nil)
                store.cache.upsert(
                    Ingredient.fixture(
                        id: DishWrites.riceId, dishId: DishWrites.dishId, name: "ご飯", quantity: 1,
                        unit: "杯", edibleGramsPerUnit: 200))
                engine = .fixture(store: store, transport: .sync())
            }

            @Test("g を単位の量に直して、材料の量にすること")
            func convertsToUnit() async throws {
                _ = try await engine.apply(
                    .answerAmountQuestion(
                        AnswerAmountQuestion.question(answer: nil), grams: 300), in: .gmt)

                #expect(try DishWrites.rice(in: store).quantity == 1.5)
            }
        }

        @Suite("覚えたことのある答えを変えるとき")
        struct Changing {
            let store: SyncBoxMock<RecordCacheMock>
            let engine: SyncEngine
            let answered = AnswerAmountQuestion.question(
                answer: .init(grams: 200, rememberedNoteId: UUID()))

            init() async throws {
                store = try await AnswerAmountQuestion.store(answer: answered.answer)
                engine = .fixture(store: store, transport: .sync())
            }

            @Test("違う量なら、答えを替え、覚えたこととのつながりを外すこと")
            func replacesAnswer() async throws {
                _ = try await engine.apply(.answerAmountQuestion(answered, grams: 300), in: .gmt)

                #expect(store.entries.map(\.kind) == [.ingredient, .amountQuestion])
                #expect(
                    store.cache.amountQuestionCache.all().first?.answer
                        == .init(grams: 300, rememberedNoteId: nil))
            }

            @Test("材料の量も答えも同じなら、何も書かないこと")
            func ignoresSameAnswer() async throws {
                let outcome = try await engine.apply(
                    .answerAmountQuestion(answered, grams: 200), in: .gmt)

                #expect(outcome == .unwritten)
                #expect(store.entries.isEmpty)
            }

            @Test("答えたあとに直した材料の量を、同じ答えに戻すと、量を直し、覚えたことを残すこと")
            func restoresAnsweredAmount() async throws {
                store.cache.upsert(
                    Ingredient.fixture(
                        id: DishWrites.riceId, dishId: DishWrites.dishId, name: "ご飯",
                        quantity: 250, quantitySource: .corrected))

                _ = try await engine.apply(.answerAmountQuestion(answered, grams: 200), in: .gmt)

                #expect(try DishWrites.rice(in: store).quantity == 200)
                #expect(
                    store.cache.amountQuestionCache.all().first?.answer == answered.answer)
            }
        }
    }
}
