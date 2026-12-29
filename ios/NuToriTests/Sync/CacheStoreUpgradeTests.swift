import Foundation
import NuToriAPI
import NuToriCore
import SwiftData
import Testing

@testable import NuTori

@Suite("App Store の 1.3.2 から更新して最初に開くとき")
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

    private static func writeCacheStore(in directory: URL) throws {
        let folder = directory.appending(path: "CacheStore", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let container = try StoreFiles.container(
            schema: Schema([CacheStoreSchemaVersion132.CachedAiUtterance.self]), plan: nil,
            name: "CacheStore", at: folder.appending(path: "CacheStore.store"))
        try withExtendedLifetime(container) {
            container.mainContext.insert(
                CacheStoreSchemaVersion132.CachedAiUtterance(body: "前の版で届いた返事"))
            try container.mainContext.save()
        }
    }
}

private nonisolated enum CacheStoreSchemaVersion132 {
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
