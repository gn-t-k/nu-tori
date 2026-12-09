import Foundation
import NuToriCore
import SwiftData

nonisolated enum LegacyRecordStore {
    enum Outcome: Equatable {
        case absent
        case carriedOver(droppedUnreadable: Bool)
        case discarded
    }

    static func url(in directory: URL) -> URL {
        directory.appending(path: "RecordStore", directoryHint: .isDirectory)
            .appending(path: "RecordStore.store")
    }

    @MainActor static func carryOver(from url: URL, into pending: ModelContext) throws -> Outcome {
        guard StoreFiles.exists(at: url) else { return .absent }
        let contents: Contents
        do {
            contents = try read(at: url)
        } catch {
            guard
                StoreFiles.isUnmigratableShape(
                    error, schema: schema, plan: nil, name: storeName, at: url)
            else {
                throw SwiftDataSyncStore.NotOpened(cause: error)
            }
            try remove(at: url)
            return .discarded
        }
        try write(contents, into: pending)
        try remove(at: url)
        return .carriedOver(droppedUnreadable: contents.droppedUnreadable)
    }

    private struct Contents {
        let pendingWrites: [PendingWriteRow]
        let healthSyncState: HealthSyncStateRow?
        let droppedUnreadable: Bool
    }

    private static let storeName = "RecordStore"

    private static var schema: Schema {
        Schema(versionedSchema: LegacyRecordStoreSchemaV2.self)
    }

    private static func read(at url: URL) throws -> Contents {
        let container = try StoreFiles.container(
            schema: schema, plan: nil, name: storeName, at: url)
        let context = ModelContext(container)
        var writes: [PendingWriteRow] = []
        var droppedUnreadable = false
        for legacy in try context.fetch(
            FetchDescriptor<LegacyRecordStoreSchemaV2.CachedPendingWrite>())
        {
            guard let kind = PendingWriteContent.kindName(ofVersion1Content: legacy.operationJSON)
            else {
                droppedUnreadable = true
                continue
            }
            writes.append(
                PendingWriteRow(
                    writeId: legacy.writeId,
                    enqueuedAt: legacy.enqueuedAt,
                    kind: kind.rawValue,
                    content: legacy.operationJSON
                ))
        }
        let health = try context.fetch(
            FetchDescriptor<LegacyRecordStoreSchemaV2.CachedHealthSyncState>()
        ).first.map {
            HealthSyncStateRow(
                singletonKey: HealthSyncStateRow.onlyKey,
                anchorData: $0.anchorData,
                hasWrittenCachedManualRecords: $0.hasWrittenCachedManualRecords
            )
        }
        return Contents(
            pendingWrites: writes, healthSyncState: health, droppedUnreadable: droppedUnreadable)
    }

    @MainActor private static func write(_ contents: Contents, into context: ModelContext) throws {
        let existing = Set(try context.fetch(FetchDescriptor<PendingWriteRow>()).map(\.writeId))
        for row in contents.pendingWrites where !existing.contains(row.writeId) {
            context.insert(row)
        }
        if let health = contents.healthSyncState {
            if let current = try context.fetch(FetchDescriptor<HealthSyncStateRow>()).first {
                current.anchorData = health.anchorData
                current.hasWrittenCachedManualRecords = health.hasWrittenCachedManualRecords
            } else {
                context.insert(health)
            }
        }
        try context.save()
    }

    private static func remove(at url: URL) throws {
        do {
            try StoreFiles.remove(at: url)
        } catch {
            throw SwiftDataSyncStore.NotOpened(cause: error)
        }
    }
}
