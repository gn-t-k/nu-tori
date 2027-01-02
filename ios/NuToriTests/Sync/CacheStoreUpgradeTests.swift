import Foundation
import NuToriAPI
import NuToriCore
import SwiftData
import Testing

@testable import NuTori

@Suite("前の版から更新して最初に開くとき")
@MainActor
struct CacheStoreUpgradeTests {
    let store: SwiftDataSyncStore

    init() throws {
        let directory = SwiftDataSyncStoreTests.makeDirectory()
        try Self.writeCacheStore(in: directory)
        store = try SwiftDataSyncStore(directory: directory)
    }

    @Test("キャッシュを消さず、前の記録を読めること")
    func keepsCachedRecords() async throws {
        let utterances = try await store.read(AiUtteranceSyncing.self) { try $0.all() }

        #expect(utterances.map(\.body) == ["前の版で届いた返事"])
        #expect(utterances.map(\.mealCorrections) == [[]])
    }

    @Test("取り終えた位置を読め、あとから取る分が無いこと")
    func keepsSyncState() async throws {
        #expect(
            try await store.syncState()
                == SyncState(
                    afterSequence: 42, hasCompletedInitialPull: true,
                    readableKinds: [.aiUtterance], startedOn: "2026-09-22", readingVersion: 2,
                    awaitedHistory: nil, completeFrom: nil))
    }

    private static func writeCacheStore(in directory: URL) throws {
        let folder = directory.appending(path: "CacheStore", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let container = try StoreFiles.container(
            schema: Schema([
                CacheStoreSchemaBeforeUpdate.CachedAiUtterance.self,
                CacheStoreSchemaBeforeUpdate.CachedSyncState.self,
            ]), plan: nil,
            name: "CacheStore", at: folder.appending(path: "CacheStore.store"))
        try withExtendedLifetime(container) {
            container.mainContext.insert(
                CacheStoreSchemaBeforeUpdate.CachedAiUtterance(body: "前の版で届いた返事"))
            container.mainContext.insert(CacheStoreSchemaBeforeUpdate.CachedSyncState())
            try container.mainContext.save()
        }
    }
}

private nonisolated enum CacheStoreSchemaBeforeUpdate {
    @Model
    nonisolated final class CachedSyncState {
        @Attribute(.unique) var singletonKey: String
        var afterSequence: Int
        var hasCompletedInitialPull: Bool
        var readableKinds: [String]
        var startedOn: String?
        var readingVersion: Int = 0

        init() {
            singletonKey = "sync-state"
            afterSequence = 42
            hasCompletedInitialPull = true
            readableKinds = ["ai-utterance"]
            startedOn = "2026-09-22"
            readingVersion = 2
        }
    }

    @Model
    nonisolated final class CachedAiUtterance {
        @Attribute(.unique) var utteranceId: UUID
        var body: String
        var sentTextId: UUID
        var mealIds: [UUID]

        init(body: String) {
            utteranceId = UUID()
            self.body = body
            sentTextId = UUID()
            mealIds = []
        }
    }
}
