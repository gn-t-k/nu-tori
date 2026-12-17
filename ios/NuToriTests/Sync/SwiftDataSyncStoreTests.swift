import CoreData
import Foundation
import NuToriCore
import Testing

@testable import NuTori

@Suite("記録の置き場を開く")
struct SwiftDataSyncStoreTests {
    @Suite("移行の段で扱えない形のファイルのとき")
    @MainActor
    struct UnmigratableShape {
        let directory: URL
        let pendingDirectory: URL
        let originalFiles: [String: Data]

        init() throws {
            directory = SwiftDataSyncStoreTests.makeDirectory()
            pendingDirectory = directory.appending(
                path: "PendingStore", directoryHint: .isDirectory)
            try FileManager.default.createDirectory(
                at: pendingDirectory, withIntermediateDirectories: true)
            try SwiftDataSyncStoreTests.writeIncompatibleStore(
                entityName: "PendingWriteRow",
                at: pendingDirectory.appending(path: "PendingStore.store"))
            originalFiles = try SwiftDataSyncStoreTests.fileBytes(in: pendingDirectory)
        }

        @Test("元のファイルを日時つきの別名に移し、空で作り直し、対処した失敗として残すこと")
        func archivesAndRecreates() throws {
            let store = try SwiftDataSyncStore(directory: directory)

            #expect(store.takeRecoveries() == [.storeRecovery])
            let after = try SwiftDataSyncStoreTests.fileBytes(in: pendingDirectory)
            for (name, bytes) in originalFiles {
                let archived = after.filter { key, value in
                    key.hasPrefix(name + ".") && value == bytes
                }
                #expect(archived.count == 1)
            }
            #expect(after["PendingStore.store"] != originalFiles["PendingStore.store"])
        }

        @Test("全消去で、退避したファイルが消え、作り直した置き場は残ること")
        func eraseRemovesArchives() async throws {
            let store = try SwiftDataSyncStore(directory: directory)

            try await store.eraseAll()

            let after = Set(try SwiftDataSyncStoreTests.fileBytes(in: pendingDirectory).keys)
            #expect(
                after.subtracting(["PendingStore.store-shm", "PendingStore.store-wal"]) == [
                    "PendingStore.store"
                ])
        }
    }

    @Suite("前の版が、今の1つの置き場を退避したファイルを残しているとき")
    @MainActor
    struct ArchivedLegacyStore {
        let directory: URL
        let legacyDirectory: URL

        init() throws {
            directory = SwiftDataSyncStoreTests.makeDirectory()
            legacyDirectory = LegacyRecordStore.url(in: directory).deletingLastPathComponent()
            try FileManager.default.createDirectory(
                at: legacyDirectory, withIntermediateDirectories: true)
            for name in ["RecordStore.store", "RecordStore.store-wal", "RecordStore.store-shm"] {
                try Data(name.utf8).write(
                    to: legacyDirectory.appending(path: name + ".20260930T120000Z"))
            }
        }

        @Test("全消去で、退避したファイルが消えること")
        func eraseRemovesArchives() async throws {
            let store = try SwiftDataSyncStore(directory: directory)

            try await store.eraseAll()

            #expect(try SwiftDataSyncStoreTests.fileBytes(in: legacyDirectory).isEmpty)
        }
    }

    @Suite("それ以外の理由で開けないとき")
    @MainActor
    struct OtherOpenFailure {
        let directory: URL
        let pendingDirectory: URL
        let originalFiles: [String: Data]

        init() throws {
            directory = SwiftDataSyncStoreTests.makeDirectory()
            pendingDirectory = directory.appending(
                path: "PendingStore", directoryHint: .isDirectory)
            try FileManager.default.createDirectory(
                at: pendingDirectory, withIntermediateDirectories: true)
            let store = pendingDirectory.appending(path: "PendingStore.store")
            try Data("not a database".utf8).write(to: store)
            try Data("shm".utf8).write(
                to: URL(filePath: store.path(percentEncoded: false) + "-shm"))
            try Data("wal".utf8).write(
                to: URL(filePath: store.path(percentEncoded: false) + "-wal"))
            originalFiles = try SwiftDataSyncStoreTests.fileBytes(in: pendingDirectory)
        }

        @Test("作り直さず、元のファイルが残ること")
        func keepsOriginalFiles() throws {
            #expect(throws: SwiftDataSyncStore.NotOpened.self) {
                _ = try SwiftDataSyncStore(directory: directory)
            }
            let after = try SwiftDataSyncStoreTests.fileBytes(in: pendingDirectory)
            #expect(after["PendingStore.store"] == originalFiles["PendingStore.store"])
            let archived = after.keys.filter { name in
                originalFiles.keys.contains { name.hasPrefix($0 + ".") }
            }
            #expect(archived.isEmpty)
        }

        @Test("開けなかった元のエラーを持つこと")
        func carriesCause() throws {
            let notOpened = try #require(throws: SwiftDataSyncStore.NotOpened.self) {
                _ = try SwiftDataSyncStore(directory: directory)
            }
            #expect(!(notOpened.cause is SwiftDataSyncStore.NotOpened))
        }
    }

    static func makeDirectory() -> URL {
        FileManager.default.temporaryDirectory.appending(
            path: "record-store-\(UUID().uuidString)", directoryHint: .isDirectory)
    }

    static func writeIncompatibleStore(entityName: String, at url: URL) throws {
        let model = NSManagedObjectModel()
        let entity = NSEntityDescription()
        entity.name = entityName
        entity.managedObjectClassName = entityName
        let kilograms = NSAttributeDescription()
        kilograms.name = "kilograms"
        kilograms.attributeType = .stringAttributeType
        kilograms.isOptional = false
        entity.properties = [kilograms]
        model.entities = [entity]
        let coordinator = NSPersistentStoreCoordinator(managedObjectModel: model)
        let store = try coordinator.addPersistentStore(
            ofType: NSSQLiteStoreType, configurationName: nil, at: url)
        // 閉じてから返す。開いたままだと、テストが開くときにまだ書き終えておらず、消すときに使用中のファイルを消すことになる
        try coordinator.remove(store)
    }

    static func fileBytes(in directory: URL) throws -> [String: Data] {
        var files: [String: Data] = [:]
        let urls = try FileManager.default.contentsOfDirectory(
            at: directory, includingPropertiesForKeys: nil)
        for url in urls {
            files[url.lastPathComponent] = try Data(contentsOf: url)
        }
        return files
    }
}
