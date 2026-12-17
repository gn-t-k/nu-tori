import Foundation
import NuToriAPI
import NuToriCore
import Testing

@Suite("いつもの料理の同期の形")
struct UsualDishesSyncingTests {
    @Suite("まだ何も持っていなくて、取りに行った変更をキャッシュに当てるとき")
    struct ApplyingToEmpty {
        let syncing = UsualDishesSyncing()
        let cache = MemorySingleRecordCache<UsualDishes>()

        @Test("いつもの料理の無い変更では、キャッシュに無いこと")
        func startsEmpty() throws {
            try syncing.apply([.unknown(kind: "note")], to: cache)

            #expect(cache.read() == nil)
        }

        @Suite("並びが届いたとき")
        struct ListArrived {
            let syncing = UsualDishesSyncing()
            let cache = MemorySingleRecordCache<UsualDishes>()
            let arrived = [UUID(), UUID(), UUID()]

            init() throws {
                try syncing.apply([.usualDishes(SyncedUsualDishes(dishIds: arrived))], to: cache)
            }

            @Test("届いた並びを、順を変えずにキャッシュに入れること")
            func storesArrivedOrder() {
                #expect(cache.read() == UsualDishes(dishIds: arrived))
            }
        }
    }

    @Suite("いつもの料理を持っていて、取りに行った変更をキャッシュに当てるとき")
    struct Applying {
        let syncing = UsualDishesSyncing()
        let cache = MemorySingleRecordCache<UsualDishes>()
        let held = UsualDishes(dishIds: [UUID(), UUID()])

        init() throws {
            try syncing.apply([.usualDishes(SyncedUsualDishes(dishIds: held.dishIds))], to: cache)
        }

        @Suite("新しい並びが届いたとき")
        struct NewListArrived {
            let syncing = UsualDishesSyncing()
            let cache = MemorySingleRecordCache<UsualDishes>()
            let arrived = [UUID()]

            init() throws {
                try syncing.apply(
                    [.usualDishes(SyncedUsualDishes(dishIds: [UUID(), UUID()]))], to: cache)
                try syncing.apply([.usualDishes(SyncedUsualDishes(dishIds: arrived))], to: cache)
            }

            @Test("料理ごとに差し替えず、届いた並びで置き換えること")
            func replacesWholeList() {
                #expect(cache.read() == UsualDishes(dishIds: arrived))
            }
        }

        @Test("候補が無くなった印で、空にすること")
        func clearsOnAbsence() throws {
            try syncing.apply([.usualDishesAbsence], to: cache)

            #expect(cache.read() == nil)
        }

        @Test("料理が1つも無い並びが届いたら、空にすること")
        func clearsOnEmptyList() throws {
            try syncing.apply([.usualDishes(SyncedUsualDishes(dishIds: []))], to: cache)

            #expect(cache.read() == nil)
        }

        @Test("無くなった印のあとに並びが届いたら、最後に届いた並びにすること")
        func keepsLatestUpdate() throws {
            try syncing.apply(
                [.usualDishesAbsence, .usualDishes(SyncedUsualDishes(dishIds: held.dishIds))],
                to: cache)

            #expect(cache.read() == held)
        }

        @Test("いつもの料理の無い変更は、キャッシュの並びを変えないこと")
        func keepsListWithoutChange() throws {
            try syncing.apply([.dishDeletion(dishId: held.dishIds[0])], to: cache)

            #expect(cache.read() == held)
        }

        @Test("空にすると、並びがキャッシュから無くなること")
        func erases() throws {
            try syncing.erase(cache)

            #expect(cache.read() == nil)
        }
    }
}
