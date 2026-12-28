import Foundation
import Testing

@testable import NuToriAPI

extension FakeSyncServerTests {
    static let sentAt = Date(timeIntervalSince1970: 1_790_000_000)

    static func sentText(_ body: String) -> SyncedSentText {
        SyncedSentText(
            id: UUID(), body: body, sentAt: sentAt,
            timeZone: TimeZone(identifier: "Asia/Tokyo")!)
    }

    static func answers(_ body: String) -> FakeSyncServer.SentTextAnswer? {
        switch body {
        case "昼はうどん": .meal(replyAsConversation: "うどんの話ですね。")
        case "こんにちは": .reply("こんにちは。")
        case "次は？": .failsThenReply("野菜を足しましょう。")
        // swiftlint:disable:next no_default_in_switch - テストで決めた文章のほかには答えない
        default: nil
        }
    }

    static func client(answerPulls: Int) -> NuToriAPIClient {
        client(
            .init(
                records: [], startedOn: startedOn, answerSentText: answers,
                sentTextAnswerPulls: answerPulls))
    }

    static func changes(_ result: NuToriAPIClient.PullSyncChangesResult) -> [SyncChange] {
        guard case .pulled(let page) = result else { return [] }
        return page.changes
    }

    static func next(_ result: NuToriAPIClient.PullSyncChangesResult) -> Int {
        guard case .pulled(let page) = result else { return 0 }
        return page.nextAfterSequence
    }

    static func status(_ changes: [SyncChange]) -> SyncedSentTextStatus? {
        changes.compactMap { if case .sentTextStatus(let status) = $0 { status } else { nil } }.last
    }

    @Suite("会話の文章を受け付けたとき")
    struct ConversationText {
        @Test("答えるまでの取得の回数までは読み分けを待ち、その回の取得で会話にして返事を返すこと")
        func repliesOnAnswerPull() async throws {
            let client = FakeSyncServerTests.client(answerPulls: 2)
            let sentText = FakeSyncServerTests.sentText("こんにちは")
            _ = try await client.pushSyncWrites(
                [.createSentText(writeId: UUID(), sentText: sentText)], isFinalBatch: true,
                clientState: .fixture())

            let first = try await client.pullSyncChanges(afterSequence: 0, clientState: .fixture())
            let second = try await client.pullSyncChanges(
                afterSequence: FakeSyncServerTests.next(first), clientState: .fixture())

            #expect(
                FakeSyncServerTests.status(FakeSyncServerTests.changes(first))
                    == .init(
                        sentTextId: sentText.id, classification: .pending, reply: .notRequested))
            let replies = FakeSyncServerTests.changes(second).compactMap { change in
                if case .aiUtterance(let reply) = change { reply } else { nil }
            }
            #expect(replies.map(\.body) == ["こんにちは。"])
            #expect(replies.map(\.sentTextId) == [sentText.id])
            #expect(
                FakeSyncServerTests.status(FakeSyncServerTests.changes(second))
                    == .init(
                        sentTextId: sentText.id, classification: .conversation, reply: .replied))
        }
    }

    @Suite("食事の直しを伝える文章を受け付けたとき")
    struct CorrectionText {
        let mealId = UUID()
        let dishId = UUID()
        let riceId = UUID()
        let client: NuToriAPIClient

        init() {
            let mealId = mealId
            let halvedRice = Self.rice(id: riceId, dishId: dishId, quantity: 100)
            let corrections = Self.corrections(mealId: mealId, dishId: dishId)
            let halved = Self.curry(id: dishId, mealId: mealId, quantity: 0.5)
            client = FakeSyncServerTests.client(
                .init(
                    records: [
                        .dish(Self.curry(id: dishId, mealId: mealId, quantity: 1)),
                        .ingredient(Self.rice(id: riceId, dishId: dishId, quantity: 200)),
                    ],
                    startedOn: FakeSyncServerTests.startedOn,
                    answerSentText: { _ in
                        .replyCorrectingMeals(
                            "直しました。", mealIds: [mealId], corrections,
                            changes: [.dish(halved), .ingredient(halvedRice)])
                    }))
        }

        private static func corrections(mealId: UUID, dishId: UUID) -> [MealCorrection] {
            func correction(_ name: String, _ change: MealCorrection.Change) -> MealCorrection {
                MealCorrection(mealId: mealId, dishId: dishId, name: name, change: change)
            }
            let ingredient = MealCorrection.IngredientPlace(ingredientId: dishId, dishName: "親子丼")
            return [
                correction("カレーライス", .dishQuantity(.init(unit: "人前", from: 1, to: 0.5))),
                correction("納豆ごはん", .dishName(to: "卵かけごはん")),
                correction("味噌汁", .dishDeletion),
                correction(
                    "ご飯", .ingredientQuantity(ingredient, .init(unit: "g", from: 200, to: 250))),
                correction("ドレッシング", .ingredientDeletion(ingredient)),
            ]
        }

        private static func curry(id: UUID, mealId: UUID, quantity: Double) -> SyncedDish {
            SyncedDish(
                id: id, mealId: mealId, name: "カレーライス",
                quantity: .init(value: quantity, unit: "人前", source: .estimated),
                positionInMeal: 0, version: 1)
        }

        private static func rice(id: UUID, dishId: UUID, quantity: Double) -> SyncedIngredient {
            SyncedIngredient(
                id: id, dishId: dishId, name: "ご飯", quantity: quantity,
                quantitySource: .estimated, unit: "g", edibleGramsPerUnit: 1, positionInDish: 0,
                nutrientSource: .estimated, nutrients: ["energy_kcal": 150])
        }

        private func sendCorrection() async throws -> [SyncChange] {
            _ = try await client.pushSyncWrites(
                [
                    .createSentText(
                        writeId: UUID(), sentText: FakeSyncServerTests.sentText("半分残した"))
                ], isFinalBatch: true, clientState: .fixture())
            return FakeSyncServerTests.changes(
                try await client.pullSyncChanges(afterSequence: 0, clientState: .fixture()))
        }

        private func replies(in changes: [SyncChange]) -> [SyncedAiUtterance] {
            changes.compactMap { if case .aiUtterance(let reply) = $0 { reply } else { nil } }
        }

        @Test("直した料理と、当てた直しを付けた返事を、一緒に返すこと")
        func correctsWithReply() async throws {
            let changes = try await sendCorrection()

            #expect(changes.contains(.dish(Self.curry(id: dishId, mealId: mealId, quantity: 0.5))))
            let reply = try #require(replies(in: changes).first)
            #expect(reply.body == "直しました。")
            #expect(reply.mealIds == [mealId])
            #expect(reply.mealCorrections == Self.corrections(mealId: mealId, dishId: dishId))
            #expect(reply.mealCorrectionsUndo == .available)
        }

        @Test("元に戻す書き込みを受け付けると、直す前の料理と材料を新しい ID で作り直し、返事を元に戻した返事にすること")
        func restoresUnderNewId() async throws {
            let corrected = try await sendCorrection()
            let reply = try #require(replies(in: corrected).first)

            _ = try await client.pushSyncWrites(
                [.undoMealCorrections(writeId: UUID(), aiUtteranceId: reply.id)],
                isFinalBatch: true, clientState: .fixture())

            let changes = FakeSyncServerTests.changes(
                try await client.pullSyncChanges(afterSequence: 0, clientState: .fixture()))
            #expect(replies(in: changes).map(\.mealCorrectionsUndo) == [.undone])
            #expect(changes.contains(.dishDeletion(dishId: dishId)))
            #expect(changes.contains(.ingredientDeletion(ingredientId: riceId)))
            let dishes = changes.compactMap { if case .dish(let dish) = $0 { dish } else { nil } }
            let restored = try #require(dishes.first)
            #expect(dishes == [Self.curry(id: restored.id, mealId: mealId, quantity: 1)])
            #expect(restored.id != dishId)
            let ingredients = changes.compactMap {
                if case .ingredient(let ingredient) = $0 { ingredient } else { nil }
            }
            #expect(ingredients.map(\.dishId) == [restored.id])
            #expect(ingredients.map(\.quantity) == [200])
        }
    }

    @Suite("食事の文章を受け付けたとき")
    struct MealText {
        @Test("送った時刻の文章の食事を推定中で作り、会話として送り直すと食事を消して返事を返すこと")
        func createsWrittenMealAndRepliesWhenResent() async throws {
            let client = FakeSyncServerTests.client(answerPulls: 1)
            let sentText = FakeSyncServerTests.sentText("昼はうどん")
            _ = try await client.pushSyncWrites(
                [.createSentText(writeId: UUID(), sentText: sentText)], isFinalBatch: true,
                clientState: .fixture())
            let classified = try await client.pullSyncChanges(
                afterSequence: 0, clientState: .fixture())
            let meals = FakeSyncServerTests.changes(classified).compactMap { change in
                if case .meal(let meal) = change { meal } else { nil }
            }
            _ = try await client.pushSyncWrites(
                [.resendSentTextAsConversation(writeId: UUID(), sentTextId: sentText.id)],
                isFinalBatch: true, clientState: .fixture())
            let resent = try await client.pullSyncChanges(
                afterSequence: FakeSyncServerTests.next(classified), clientState: .fixture())

            let meal = try #require(meals.first)
            #expect(meals.count == 1)
            #expect(meal.entryMethod == .written(sentTextId: sentText.id))
            #expect(meal.eatenAt == FakeSyncServerTests.sentAt)
            #expect(meal.photoIds.isEmpty)
            #expect(
                FakeSyncServerTests.changes(classified).contains(
                    .mealEstimationStatus(.init(mealId: meal.id, status: .estimating))))
            #expect(
                FakeSyncServerTests.status(FakeSyncServerTests.changes(classified))
                    == .init(sentTextId: sentText.id, classification: .meal, reply: .notRequested))
            #expect(FakeSyncServerTests.changes(resent).contains(.mealDeletion(mealId: meal.id)))
            #expect(
                FakeSyncServerTests.changes(resent).compactMap { change in
                    if case .aiUtterance(let reply) = change { reply.body } else { nil }
                } == ["うどんの話ですね。"])
        }
    }

    @Suite("1回めは返事を作れない文章を受け付けたとき")
    struct FailingText {
        @Test("作れなかったにし、送り直すと返事を返すこと")
        func failsThenRepliesWhenResent() async throws {
            let client = FakeSyncServerTests.client(answerPulls: 1)
            let sentText = FakeSyncServerTests.sentText("次は？")
            _ = try await client.pushSyncWrites(
                [.createSentText(writeId: UUID(), sentText: sentText)], isFinalBatch: true,
                clientState: .fixture())
            let failed = try await client.pullSyncChanges(afterSequence: 0, clientState: .fixture())
            _ = try await client.pushSyncWrites(
                [.resendSentText(writeId: UUID(), sentTextId: sentText.id)], isFinalBatch: true,
                clientState: .fixture())
            let resent = try await client.pullSyncChanges(
                afterSequence: FakeSyncServerTests.next(failed), clientState: .fixture())

            #expect(
                FakeSyncServerTests.status(FakeSyncServerTests.changes(failed))
                    == .init(
                        sentTextId: sentText.id, classification: .conversation,
                        reply: .failed(.retriesExhausted)))
            #expect(
                FakeSyncServerTests.changes(resent).compactMap { change in
                    if case .aiUtterance(let reply) = change { reply.body } else { nil }
                } == ["野菜を足しましょう。"])
            #expect(
                FakeSyncServerTests.status(FakeSyncServerTests.changes(resent))
                    == .init(
                        sentTextId: sentText.id, classification: .conversation, reply: .replied))
        }
    }
}
