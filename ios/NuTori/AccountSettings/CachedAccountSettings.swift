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
    var remindsMeals: Bool?
    var remindsWeight: Bool?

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
            remembersHealthConditions: remembersHealthConditions, remindsMeals: remindsMeals,
            remindsWeight: remindsWeight)
    }

    func apply(_ settings: AccountSettings) {
        settingsId = settings.id
        sendsUsageData = settings.sendsUsageData
        showsMealFeedback = settings.showsMealFeedback
        remembersFromConversation = settings.remembersFromConversation
        remembersHealthConditions = settings.remembersHealthConditions
        remindsMeals = settings.remindsMeals
        remindsWeight = settings.remindsWeight
    }

    static let onlyKey = "account-settings"
}
