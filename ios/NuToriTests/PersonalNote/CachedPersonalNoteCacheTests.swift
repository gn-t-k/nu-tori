import Foundation
import NuToriCore
import SwiftData
import Testing

@testable import NuTori

@Suite("覚えていることのキャッシュの行")
struct CachedPersonalNoteCacheTests {
    @Suite("2つ足したとき")
    @MainActor
    struct Filled {
        let store: SwiftDataSyncStore
        let cache: SwiftDataKeyedRecordCache<CachedPersonalNote>
        let shrimp = PersonalNote(
            id: UUID(), body: "えびは食べられない", addedAt: Date(timeIntervalSince1970: 1_792_368_000))
        let coffee = PersonalNote(
            id: UUID(), body: "コーヒーは朝だけ", addedAt: Date(timeIntervalSince1970: 1_792_368_060))

        init() throws {
            store = try SwiftDataSyncStore(inMemory: true)
            cache = SwiftDataKeyedRecordCache(context: store.container.mainContext)
            try cache.upsert(shrimp)
            try cache.upsert(coffee)
            try cache.context.save()
        }

        @Test("足したものと同じものを読めること")
        func readsBackSameRecords() throws {
            #expect(Set(try cache.savedRecords()) == [shrimp, coffee])
        }

        @Test("同じ ID で足すと、行を増やさず値が替わること")
        func replaces() throws {
            let revised = PersonalNote(
                id: coffee.id, body: "コーヒーは飲まない", addedAt: coffee.addedAt)

            try cache.upsert(revised)

            let saved = try cache.savedRecords()
            #expect(saved.count == 2)
            #expect(Set(saved) == [shrimp, revised])
        }

        @Test("ID で消すと、その行だけが無くなること")
        func removesById() throws {
            try cache.remove(id: shrimp.id)

            #expect(try cache.savedRecords() == [coffee])
        }

        @Test("すべて消すと、行が無くなること")
        func removesAll() throws {
            try cache.removeAll()

            #expect(try cache.savedRecords().isEmpty)
        }
    }
}
