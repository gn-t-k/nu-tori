import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

@Suite("送り待ちの箱に当てる結果を、保存ごとに分ける")
struct SyncBoxResultTests {
    @Suite("2つの種類の変更が、1回の保存の上限を超えて並ぶとき")
    struct ManyChanges {
        let meals: [SyncChange]
        let dishes: [SyncChange]
        let entry: PendingEntry
        let resolvedWriteId: UUID
        let parts: [SyncBoxResult]

        init() {
            meals = (0..<150).map { _ in .mealDeletion(mealId: UUID()) }
            dishes = (0..<30).map { _ in .dishDeletion(dishId: UUID()) }
            entry = RecordKindMock.entry(recordId: UUID())
            resolvedWriteId = UUID()
            parts = SyncBoxResult(
                enqueuing: [entry], resolvedWriteIds: [resolvedWriteId],
                kindChanges: KindChanges.grouping(meals + dishes),
                syncState: .fixture(afterSequence: 7)
            ).splitForSaving()
        }

        @Test("種類ごとに 100 件までに分け、並びを変えず、取りこぼさないこと")
        func splitsKeepingOrder() {
            #expect(
                parts.map { $0.kindChanges.map(\.kind) } == [[.meal], [.meal], [.dish]])
            #expect(parts.map { $0.kindChanges.flatMap(\.changes).count } == [100, 50, 30])
            #expect(
                parts.flatMap(\.kindChanges).flatMap(\.changes) == meals + dishes)
        }

        @Test("通し番号は、最後の保存でだけ書くこと")
        func writesSequenceLast() {
            #expect(parts.map { $0.syncState?.afterSequence } == [nil, nil, 7])
        }

        @Test("送り待ちは最初に足し、消すのは最後であること")
        func addsPendingFirstAndRemovesLast() {
            #expect(parts.map(\.enqueuing) == [[entry], [], []])
            #expect(parts.map(\.resolvedWriteIds) == [[], [], [resolvedWriteId]])
        }
    }

    @Suite("変更が、1回の保存の上限ちょうどのとき")
    struct ChangesAtLimit {
        @Test("分けないこと")
        func keepsWhole() {
            let result = SyncBoxResult(
                enqueuing: [RecordKindMock.entry(recordId: UUID())], resolvedWriteIds: [UUID()],
                kindChanges: KindChanges.grouping(
                    (0..<100).map { _ in .mealDeletion(mealId: UUID()) }),
                syncState: .fixture(afterSequence: 7))

            #expect(result.splitForSaving() == [result])
        }
    }

    @Suite("変更が無く、通し番号だけのとき")
    struct OnlySequence {
        @Test("分けないこと")
        func keepsWhole() {
            let result = SyncBoxResult(syncState: .fixture(afterSequence: 7))

            #expect(result.splitForSaving() == [result])
        }
    }
}
