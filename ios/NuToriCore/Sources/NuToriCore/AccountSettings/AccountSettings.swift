public import Foundation

public struct AccountSettings: Sendable, Equatable {
    public let id: UUID
    public let sendsUsageData: Bool
    // nil は、まだ答えていない
    public let showsMealFeedback: Bool?

    public init(id: UUID, sendsUsageData: Bool, showsMealFeedback: Bool?) {
        self.id = id
        self.sendsUsageData = sendsUsageData
        self.showsMealFeedback = showsMealFeedback
    }

    public static func showsMealFeedback(_ settings: AccountSettings?) -> Bool {
        settings?.showsMealFeedback ?? true
    }

    public static func id(forAccountId accountId: String) -> UUID {
        let namespace = UUID(uuidString: "7A1020F0-70CA-4480-A4CB-870A492DE746")!
        return NameBasedUUID.version5(namespace: namespace, name: accountId)
    }
}
