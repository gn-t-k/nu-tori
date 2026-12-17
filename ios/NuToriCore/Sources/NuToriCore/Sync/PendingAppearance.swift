public import Foundation

public struct PendingAppearance: Hashable, Sendable {
    public static let none = PendingAppearance(undelivered: .none, unsentDishIds: [])

    public let undelivered: UndeliveredRecords
    public let unsentDishIds: Set<UUID>

    public init(undelivered: UndeliveredRecords, unsentDishIds: Set<UUID>) {
        self.undelivered = undelivered
        self.unsentDishIds = unsentDishIds
    }

    public init(pendingEntries: [PendingEntry], kinds: [any SyncedRecordKind]) {
        self.init(
            undelivered: UndeliveredRecords(pendingEntries: pendingEntries, kinds: kinds),
            unsentDishIds: DishSyncing.unsentDishIds(in: pendingEntries))
    }
}
