import Foundation
import NuToriCore

@testable import NuTori

extension SwiftDataSyncStore {
    func save(_ record: WeightRecord, enqueuing write: PendingWeightRecordWrite) async throws {
        try await apply(WeightRecordSyncing().saving(record, enqueuing: write))
    }

    func save(_ settings: AccountSettings, enqueuing write: PendingAccountSettingsWrite)
        async throws
    {
        try await apply(AccountSettingsSyncKind().saving(settings, enqueuing: write))
    }

    func saveSyncState(_ state: SyncState) async throws {
        try await apply(SyncBoxResult(syncState: state))
    }

    func pendingWeightRecordWritesOldestFirst() async throws -> [PendingWeightRecordWrite] {
        try await pendingEntries().map { try PendingWeightRecordWrite(entry: $0) }
    }

    func pendingAccountSettingsWritesOldestFirst() async throws -> [PendingAccountSettingsWrite] {
        try await pendingEntries().map { try PendingAccountSettingsWrite(entry: $0) }
    }
}
