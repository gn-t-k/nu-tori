import Foundation
import NuToriCore
import SwiftData

typealias HealthSyncStateRow = PendingStoreSchemaV2.HealthSyncStateRow

extension HealthSyncStateRow {
    convenience init(_ state: HealthSyncState) {
        self.init(
            singletonKey: Self.onlyKey,
            anchorData: state.anchor?.data,
            hasWrittenCachedManualRecords: state.hasWrittenCachedManualRecords
        )
    }

    func healthSyncState() -> HealthSyncState {
        HealthSyncState(
            anchor: anchorData.map { HealthAnchor(data: $0) },
            hasWrittenCachedManualRecords: hasWrittenCachedManualRecords
        )
    }

    func apply(_ update: HealthSyncStateUpdate) {
        switch update {
        case .anchor(let anchor):
            anchorData = anchor.data
        case .hasWrittenCachedManualRecords(let hasWritten):
            hasWrittenCachedManualRecords = hasWritten
        }
    }

    static var onlyKey: String { "health-sync-state" }
}
