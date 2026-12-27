import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedAccountSettings {
    @Attribute(.unique) var singletonKey: String
    var settingsId: UUID
    var sendsUsageData: Bool
    var showsMealFeedback: Bool?
    var remembersFromConversation: Bool?
    var remembersHealthConditions: Bool?

    init(_ settings: AccountSettings) {
        singletonKey = Self.onlyKey
        settingsId = UUID()
        sendsUsageData = false
        apply(settings)
    }

    func accountSettings() -> AccountSettings {
        AccountSettings(
            id: settingsId, sendsUsageData: sendsUsageData, showsMealFeedback: showsMealFeedback,
            remembersFromConversation: remembersFromConversation,
            remembersHealthConditions: remembersHealthConditions)
    }

    func apply(_ settings: AccountSettings) {
        settingsId = settings.id
        sendsUsageData = settings.sendsUsageData
        showsMealFeedback = settings.showsMealFeedback
        remembersFromConversation = settings.remembersFromConversation
        remembersHealthConditions = settings.remembersHealthConditions
    }

    static let onlyKey = "account-settings"
}
