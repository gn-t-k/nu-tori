import Foundation
import NuToriAPI
import NuToriCore
import Testing

@Suite("覚えていることの同期の形")
struct PersonalNoteSyncingTests {
    @Suite("取りに行った変更をキャッシュに当てるとき")
    struct Applying {
        let syncing = PersonalNoteSyncing()
        let cache = MemoryKeyedRecordCache<PersonalNote, UUID>(id: \.id)
        let shrimpId = UUID()
        let coffeeId = UUID()
        let addedAt = Date(timeIntervalSince1970: 1_792_368_000)

        init() throws {
            try syncing.apply(
                [
                    .personalNote(.init(id: shrimpId, body: "えびは食べられない", addedAt: addedAt)),
                    .personalNote(.init(id: coffeeId, body: "コーヒーは朝だけ", addedAt: addedAt)),
                ], to: cache)
        }

        @Test("届いた覚えていることがキャッシュに入ること")
        func storesArrivedNotes() {
            #expect(
                Set(cache.all()) == [
                    PersonalNote(id: shrimpId, body: "えびは食べられない", addedAt: addedAt),
                    PersonalNote(id: coffeeId, body: "コーヒーは朝だけ", addedAt: addedAt),
                ])
        }

        @Test("書き換えと削除が届くと、その値と、無いことにそろえること")
        func appliesReplacementAndDeletion() throws {
            try syncing.apply(
                [
                    .personalNote(.init(id: coffeeId, body: "コーヒーは飲まない", addedAt: addedAt)),
                    .personalNoteDeletion(personalNoteId: shrimpId),
                ], to: cache)

            #expect(
                cache.all() == [PersonalNote(id: coffeeId, body: "コーヒーは飲まない", addedAt: addedAt)])
        }

        @Test("ほかの種類の変更は、キャッシュを変えないこと")
        func skipsOtherKinds() throws {
            try syncing.apply([.mealDeletion(mealId: shrimpId)], to: cache)

            #expect(cache.all().count == 2)
        }

        @Test("空にすると、キャッシュから無くなること")
        func erases() throws {
            try syncing.erase(cache)

            #expect(cache.all().isEmpty)
        }
    }

    @Suite("サーバーが書き込みを受け付けず、記録も無いと返したとき")
    struct RejectedWithoutRecord {
        let noteId = UUID()

        func rejection(of write: PersonalNoteWrite) throws -> KindRejection {
            try PersonalNoteSyncing().rejection(
                of: PendingPersonalNoteWrite(
                    writeId: UUID(), enqueuedAt: Date(timeIntervalSince1970: 1_792_368_000),
                    write: write
                ).entry(),
                reason: .outOfRange, current: .absent, shown: .none)
        }

        @Test("足したものと書き換えたものは、端末からも消すこと")
        func removesFromDevice() throws {
            let removing = KindRejection(
                rejectedWrite: nil, removingChanges: [.personalNoteDeletion(personalNoteId: noteId)]
            )

            #expect(try rejection(of: .create(id: noteId, body: "魚は苦手")) == removing)
            #expect(try rejection(of: .update(id: noteId, body: "魚は苦手")) == removing)
        }
    }
}
