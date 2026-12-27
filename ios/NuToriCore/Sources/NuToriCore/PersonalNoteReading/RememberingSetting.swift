public struct RememberingSetting: Hashable, Sendable {
    public var remembersFromConversation: Bool
    public var remembersHealthConditions: Bool

    public init(_ accountSettings: AccountSettings?) {
        self.init(
            remembersFromConversation: accountSettings?.remembersFromConversation ?? true,
            remembersHealthConditions: accountSettings?.remembersHealthConditions ?? true)
    }

    public init(remembersFromConversation: Bool, remembersHealthConditions: Bool) {
        self.remembersFromConversation = remembersFromConversation
        self.remembersHealthConditions = remembersHealthConditions
    }
}
