import Foundation
import NuToriCore
import NuToriTestSupport

extension SyncBoxMock where Cache == RecordCacheMock {
    var records: [UUID: WeightRecord] { cache.records }
    var settings: AccountSettings? { cache.settings }

    var pendingWeightRecords: [PendingWeightRecordWrite] {
        entries.compactMap { try? PendingWeightRecordWrite(entry: $0) }
    }

    var pendingAccountSettings: [PendingAccountSettingsWrite] {
        entries.compactMap { try? PendingAccountSettingsWrite(entry: $0) }
    }
}
