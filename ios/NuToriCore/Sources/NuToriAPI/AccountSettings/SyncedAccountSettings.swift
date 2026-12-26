public import Foundation

public struct SyncedAccountSettings: Sendable, Equatable {
    public let id: UUID
    public let sendsUsageData: Bool
    public let showsMealFeedback: Bool?

    public init(id: UUID, sendsUsageData: Bool, showsMealFeedback: Bool?) {
        self.id = id
        self.sendsUsageData = sendsUsageData
        self.showsMealFeedback = showsMealFeedback
    }
}
