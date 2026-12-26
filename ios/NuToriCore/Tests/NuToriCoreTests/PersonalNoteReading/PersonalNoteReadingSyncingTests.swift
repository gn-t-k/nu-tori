import Foundation
import NuToriAPI
import NuToriCore
import Testing

@Suite("覚えていることの読み取りの同期の形")
struct PersonalNoteReadingSyncingTests {
    @Suite("取りに行った変更をキャッシュに当てるとき")
    struct Applying {
        let syncing = PersonalNoteReadingSyncing()
        let cache = MemoryKeyedRecordCache<PersonalNoteReading, UUID>(id: \.sentTextId)
        let sentTextId = UUID()
        let changeId = UUID()
        let noteId = UUID()

        init() throws {
            try syncing.apply(
                [
                    .personalNoteReading(
                        .init(
                            sentTextId: sentTextId,
                            changes: [
                                .init(
                                    id: changeId,
                                    kind: .asked(personalNoteId: noteId, body: "痛風がある"))
                            ]))
                ], to: cache)
        }

        @Test("聞いていることが、文と一緒にキャッシュに入ること")
        func storesArrivedReading() {
            #expect(
                cache.all() == [
                    PersonalNoteReading(
                        sentTextId: sentTextId,
                        changes: [
                            .init(
                                id: changeId, kind: .asked(personalNoteId: noteId, body: "痛風がある"))
                        ])
                ])
        }

        @Test("答えたあとの値が届くと、聞いていた文を残さないこと")
        func replacesWithAnsweredValue() throws {
            try syncing.apply(
                [
                    .personalNoteReading(
                        .init(
                            sentTextId: sentTextId, changes: [.init(id: changeId, kind: .declined)])
                    )
                ], to: cache)

            #expect(
                cache.all() == [
                    PersonalNoteReading(
                        sentTextId: sentTextId, changes: [.init(id: changeId, kind: .declined)])
                ])
        }

        @Test("空にすると、キャッシュから無くなること")
        func erases() throws {
            try syncing.erase(cache)

            #expect(cache.all().isEmpty)
        }
    }
}
