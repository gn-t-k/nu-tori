import Foundation
import NuToriCore
import SwiftData
import Testing

@testable import NuTori

@Suite("いつもの料理のキャッシュの行")
struct CachedUsualDishesCacheTests {
    @MainActor static func writtenCache() throws -> (
        store: SwiftDataSyncStore, cache: SwiftDataSingleRecordCache<CachedUsualDishes>,
        usualDishes: UsualDishes
    ) {
        let store = try SwiftDataSyncStore(inMemory: true)
        let cache = SwiftDataSingleRecordCache<CachedUsualDishes>(
            context: store.container.mainContext)
        let usualDishes = UsualDishes(dishIds: [UUID(), UUID(), UUID()])
        try cache.write(usualDishes)
        try cache.context.save()
        return (store, cache, usualDishes)
    }

    @Suite("まだ何も書いていないとき")
    @MainActor
    struct Empty {
        let store: SwiftDataSyncStore
        let cache: SwiftDataSingleRecordCache<CachedUsualDishes>

        init() throws {
            store = try SwiftDataSyncStore(inMemory: true)
            cache = SwiftDataSingleRecordCache(context: store.container.mainContext)
        }

        @Test("読むと無いこと")
        func readsNothing() throws {
            #expect(try cache.savedRecord() == nil)
        }
    }

    @Suite("いつもの料理を書いたとき")
    @MainActor
    struct Written {
        let store: SwiftDataSyncStore
        let cache: SwiftDataSingleRecordCache<CachedUsualDishes>
        let usualDishes: UsualDishes

        init() throws {
            (store, cache, usualDishes) = try CachedUsualDishesCacheTests.writtenCache()
        }

        @Test("書いた並びと同じ順の並びを読めること")
        func readsBackSameRecord() throws {
            #expect(try cache.savedRecord() == usualDishes)
        }

        @Suite("別の並びを書くとき")
        @MainActor
        struct WritingAnother {
            let store: SwiftDataSyncStore
            let cache: SwiftDataSingleRecordCache<CachedUsualDishes>
            let revised: UsualDishes

            init() throws {
                (store, cache, _) = try CachedUsualDishesCacheTests.writtenCache()
                revised = UsualDishes(dishIds: [UUID()])
            }

            @Test("行を増やさず並びが替わること")
            func replaces() throws {
                try cache.write(revised)

                #expect(try cache.savedRecord() == revised)
                #expect(try cache.context.fetchCount(FetchDescriptor<CachedUsualDishes>()) == 1)
            }
        }

        @Test("空にすると、読んでも無いこと")
        func clears() throws {
            try cache.clear()

            #expect(try cache.savedRecord() == nil)
        }
    }
}
