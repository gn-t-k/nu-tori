public import Foundation

public struct SyncedUsualWeighingTime: Sendable, Equatable {
    public let id: UUID
    public let minuteOfDay: Int

    public init(id: UUID, minuteOfDay: Int) {
        self.id = id
        self.minuteOfDay = minuteOfDay
    }
}
