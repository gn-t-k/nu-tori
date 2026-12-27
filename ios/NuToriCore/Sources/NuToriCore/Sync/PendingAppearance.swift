public import Foundation

public struct PendingAppearance: Hashable, Sendable {
    public static let none = PendingAppearance(undelivered: .none, unsentDishWrites: [:])

    public let undelivered: UndeliveredRecords
    public let unsentDishWrites: [UUID: UnsentDishWrite]

    public init(undelivered: UndeliveredRecords, unsentDishWrites: [UUID: UnsentDishWrite]) {
        self.undelivered = undelivered
        self.unsentDishWrites = unsentDishWrites
    }

    public init(pendingEntries: [PendingEntry], kinds: [any SyncedRecordKind]) {
        self.init(
            undelivered: UndeliveredRecords(pendingEntries: pendingEntries, kinds: kinds),
            unsentDishWrites: UnsentDishWrite.byDishId(in: pendingEntries))
    }
}
