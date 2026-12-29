import Foundation
import NuToriCore
import NuToriTestSupport
import Testing

extension HealthSyncEngineTests {
    @Suite("ヘルスケアの体重を読んでいるあいだに、端末の記録をすべて消したとき")
    struct EraseDuringRead {
        let store: SyncBoxMock<RecordCacheMock>
        let engine: HealthSyncEngine

        init() throws {
            let store = try SyncBoxMock<RecordCacheMock>.ok(
                state: .fixture(hasCompletedInitialPull: true))
            let healthStore = HealthStoreMock.ok(
                changes: .fixture(weights: [
                    try .fixture(sampleId: HealthSyncEngineTests.firstSampleId, kilograms: 71.25)
                ]))
            healthStore.beforeAnsweringWeightChanges { try? await store.eraseAll() }
            self.store = store
            engine = .fixture(healthStore: healthStore, store: store)
        }

        @Test("読んだ体重を、キャッシュにも送り待ちにも足さないこと")
        func addsNothing() async throws {
            let imported = try await engine.importChanges()

            #expect(!imported)
            #expect(store.records.isEmpty)
            #expect(store.entries.isEmpty)
        }
    }
}
