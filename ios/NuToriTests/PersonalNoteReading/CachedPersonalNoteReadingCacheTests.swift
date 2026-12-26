import Foundation
import NuToriCore
import SwiftData
import Testing

@testable import NuTori

@Suite("覚えていることの読み取りのキャッシュの行")
struct CachedPersonalNoteReadingCacheTests {
    @Suite("どの変え方も入った読み取りを足したとき")
    @MainActor
    struct Filled {
        let store: SwiftDataSyncStore
        let cache: SwiftDataKeyedRecordCache<CachedPersonalNoteReading>
        let reading = PersonalNoteReading(
            sentTextId: UUID(),
            changes: [
                .init(id: UUID(), kind: .added(personalNoteId: UUID())),
                .init(id: UUID(), kind: .replaced(personalNoteId: UUID(), previousBody: "魚は苦手")),
                .init(id: UUID(), kind: .removed(personalNoteId: UUID(), previousBody: nil)),
                .init(id: UUID(), kind: .asked(personalNoteId: UUID(), body: "痛風がある")),
                .init(id: UUID(), kind: .declined),
                .init(id: UUID(), kind: .undone),
            ])

        init() throws {
            store = try SwiftDataSyncStore(inMemory: true)
            cache = SwiftDataKeyedRecordCache(context: store.container.mainContext)
            try cache.upsert(reading)
            try cache.context.save()
        }

        @Test("並びと変え方を保って読めること")
        func readsBackSameRecord() throws {
            #expect(try cache.savedRecords() == [reading])
        }

        @Test("同じ文章の読み取りを足すと、行を増やさず値が替わること")
        func replaces() throws {
            let answered = PersonalNoteReading(
                sentTextId: reading.sentTextId, changes: [.init(id: UUID(), kind: .declined)])

            try cache.upsert(answered)

            #expect(try cache.savedRecords() == [answered])
        }

        @Test("読めない変え方だけを飛ばすこと")
        func skipsUnreadableChange() throws {
            let row = try #require(
                try CachedPersonalNoteReading.find(
                    id: reading.sentTextId, in: store.container.mainContext))
            row.changes[0].type = "type_added_later"
            try cache.context.save()

            #expect(
                try cache.savedRecords() == [
                    PersonalNoteReading(
                        sentTextId: reading.sentTextId,
                        changes: Array(reading.changes.dropFirst()))
                ])
        }

        @Test("文章の ID で消すと、行が無くなること")
        func removesById() throws {
            try cache.remove(id: reading.sentTextId)

            #expect(try cache.savedRecords().isEmpty)
        }
    }
}
