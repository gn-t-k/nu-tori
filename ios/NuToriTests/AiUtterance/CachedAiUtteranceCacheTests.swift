import Foundation
import NuToriAPI
import NuToriCore
import SwiftData
import Testing

@testable import NuTori

@Suite("返事のキャッシュの行")
struct CachedAiUtteranceCacheTests {
    @MainActor static func filledCache() throws -> (
        store: SwiftDataSyncStore, cache: SwiftDataKeyedRecordCache<CachedAiUtterance>,
        pointing: AiUtterance, plain: AiUtterance
    ) {
        let store = try SwiftDataSyncStore(inMemory: true)
        let cache = SwiftDataKeyedRecordCache<CachedAiUtterance>(
            context: store.container.mainContext)
        let pointing = AiUtterance(
            id: UUID(), body: "たんぱく質が多かったのは、この2つの食事です。", sentTextId: UUID(),
            mealIds: [
                try #require(UUID(uuidString: "00000000-0000-4000-8000-0000000000f2")),
                try #require(UUID(uuidString: "00000000-0000-4000-8000-0000000000f1")),
            ],
            mealCorrections: [
                correction("カレーライス", .dishQuantity(.init(unit: "人前", from: 1, to: 0.5))),
                correction("納豆ごはん", .dishName(to: "卵かけごはん")),
                correction("味噌汁", .dishDeletion),
                correction(
                    "ご飯",
                    .ingredientQuantity(
                        .init(ingredientId: UUID(), dishName: "親子丼"),
                        .init(unit: "g", from: 200, to: 250))),
                correction(
                    "ドレッシング",
                    .ingredientDeletion(.init(ingredientId: UUID(), dishName: "サラダ"))),
            ], mealCorrectionsUndo: .undone)
        let plain = AiUtterance(
            id: UUID(), body: "今週は目安に届いています。", sentTextId: UUID(), mealIds: [])
        try cache.upsert(pointing)
        try cache.upsert(plain)
        try cache.context.save()
        return (store, cache, pointing, plain)
    }

    nonisolated static func correction(_ name: String, _ change: MealCorrection.Change)
        -> MealCorrection
    {
        MealCorrection(mealId: UUID(), dishId: UUID(), name: name, change: change)
    }

    @Suite("食事を指し示す返事と、指し示さない返事を足したとき")
    @MainActor
    struct Filled {
        let store: SwiftDataSyncStore
        let cache: SwiftDataKeyedRecordCache<CachedAiUtterance>
        let pointing: AiUtterance
        let plain: AiUtterance

        init() throws {
            (store, cache, pointing, plain) = try CachedAiUtteranceCacheTests.filledCache()
        }

        @Test("足した返事と同じ返事を、指し示す食事と直しの並び順を保って読めること")
        func readsBackSameRecords() throws {
            #expect(Set(try cache.savedRecords()) == [pointing, plain])
        }

        @Suite("同じ ID の返事を足すとき")
        @MainActor
        struct UpsertingSameId {
            let store: SwiftDataSyncStore
            let cache: SwiftDataKeyedRecordCache<CachedAiUtterance>
            let plain: AiUtterance
            let revised: AiUtterance

            init() throws {
                let filled = try CachedAiUtteranceCacheTests.filledCache()
                store = filled.store
                cache = filled.cache
                plain = filled.plain
                revised = AiUtterance(
                    id: filled.pointing.id, body: "脂質が多かったのは、この食事です。",
                    sentTextId: UUID(), mealIds: [UUID()],
                    mealCorrections: [CachedAiUtteranceCacheTests.correction("味噌汁", .dishDeletion)])
            }

            @Test("行を増やさず値が替わること")
            func replaces() throws {
                try cache.upsert(revised)

                let saved = try cache.savedRecords()
                #expect(saved.count == 2)
                #expect(Set(saved) == [revised, plain])
            }
        }

        @Test("ID で消すと、その返事の行だけが無くなること")
        func removesById() throws {
            try cache.remove(id: pointing.id)

            #expect(try cache.savedRecords() == [plain])
        }

        @Test("すべて消すと、行が無くなること")
        func removesAll() throws {
            try cache.removeAll()

            #expect(try cache.savedRecords().isEmpty)
        }
    }
}
