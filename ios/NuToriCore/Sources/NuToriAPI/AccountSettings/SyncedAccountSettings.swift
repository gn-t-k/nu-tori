public import Foundation

public struct SyncedAccountSettings: Sendable, Equatable {
    public internal(set) var id: UUID
    public internal(set) var sendsUsageData: Bool
    public internal(set) var showsMealFeedback: Bool?
    public internal(set) var remembersFromConversation: Bool?
    public internal(set) var remembersHealthConditions: Bool?
    public internal(set) var remindsMeals: Bool?
    public internal(set) var remindsWeight: Bool?

    public init(
        id: UUID, sendsUsageData: Bool, showsMealFeedback: Bool?, remembersFromConversation: Bool?,
        remembersHealthConditions: Bool?, remindsMeals: Bool?, remindsWeight: Bool?
    ) {
        self.id = id
        self.sendsUsageData = sendsUsageData
        self.showsMealFeedback = showsMealFeedback
        self.remembersFromConversation = remembersFromConversation
        self.remembersHealthConditions = remembersHealthConditions
        self.remindsMeals = remindsMeals
        self.remindsWeight = remindsWeight
    }
}
