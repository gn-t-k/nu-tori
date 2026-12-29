public import Foundation

public struct AccountSettings: Sendable, Equatable {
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

    public static func showsMealFeedback(_ settings: AccountSettings?) -> Bool {
        settings?.showsMealFeedback ?? true
    }

    public static func remindsMeals(_ settings: AccountSettings?) -> Bool {
        settings?.remindsMeals ?? true
    }

    public static func remindsWeight(_ settings: AccountSettings?) -> Bool {
        settings?.remindsWeight ?? true
    }

    public static func id(forAccountId accountId: String) -> UUID {
        let namespace = UUID(uuidString: "7A1020F0-70CA-4480-A4CB-870A492DE746")!
        return NameBasedUUID.version5(namespace: namespace, name: accountId)
    }
}
