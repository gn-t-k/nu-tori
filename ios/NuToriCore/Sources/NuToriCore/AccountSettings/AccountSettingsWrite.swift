public import Foundation

public enum AccountSettingsWrite: PendingWriteBody {
    case updateAccountSettings(id: UUID, sendsUsageData: Bool)
    case updateMealFeedbackSetting(id: UUID, showsMealFeedback: Bool)
    case updatePersonalNoteReadingSetting(id: UUID, remembersFromConversation: Bool)
    case updateHealthConditionNoteSetting(id: UUID, remembersHealthConditions: Bool)
    case updateMealReminderSetting(id: UUID, remindsMeals: Bool)
    case updateWeightReminderSetting(id: UUID, remindsWeight: Bool)

    public static var kindName: RecordKindName { AccountSettingsSyncKind.kindName }

    public var stored: Stored {
        switch self {
        case .updateAccountSettings(let id, let sendsUsageData):
            .updateAccountSettings(id: id, sendsUsageData: sendsUsageData)
        case .updateMealFeedbackSetting(let id, let showsMealFeedback):
            .updateMealFeedbackSetting(id: id, showsMealFeedback: showsMealFeedback)
        case .updatePersonalNoteReadingSetting(let id, let remembersFromConversation):
            .updatePersonalNoteReadingSetting(
                id: id, remembersFromConversation: remembersFromConversation)
        case .updateHealthConditionNoteSetting(let id, let remembersHealthConditions):
            .updateHealthConditionNoteSetting(
                id: id, remembersHealthConditions: remembersHealthConditions)
        case .updateMealReminderSetting(let id, let remindsMeals):
            .updateMealReminderSetting(id: id, remindsMeals: remindsMeals)
        case .updateWeightReminderSetting(let id, let remindsWeight):
            .updateWeightReminderSetting(id: id, remindsWeight: remindsWeight)
        }
    }

    public init?(stored: Stored) {
        switch stored {
        case .updateAccountSettings(let id, let sendsUsageData):
            self = .updateAccountSettings(id: id, sendsUsageData: sendsUsageData)
        case .updateMealFeedbackSetting(let id, let showsMealFeedback):
            self = .updateMealFeedbackSetting(id: id, showsMealFeedback: showsMealFeedback)
        case .updatePersonalNoteReadingSetting(let id, let remembersFromConversation):
            self = .updatePersonalNoteReadingSetting(
                id: id, remembersFromConversation: remembersFromConversation)
        case .updateHealthConditionNoteSetting(let id, let remembersHealthConditions):
            self = .updateHealthConditionNoteSetting(
                id: id, remembersHealthConditions: remembersHealthConditions)
        case .updateMealReminderSetting(let id, let remindsMeals):
            self = .updateMealReminderSetting(id: id, remindsMeals: remindsMeals)
        case .updateWeightReminderSetting(let id, let remindsWeight):
            self = .updateWeightReminderSetting(id: id, remindsWeight: remindsWeight)
        }
    }

    public enum Stored: Codable {
        case updateAccountSettings(id: UUID, sendsUsageData: Bool)
        case updateMealFeedbackSetting(id: UUID, showsMealFeedback: Bool)
        case updatePersonalNoteReadingSetting(id: UUID, remembersFromConversation: Bool)
        case updateHealthConditionNoteSetting(id: UUID, remembersHealthConditions: Bool)
        case updateMealReminderSetting(id: UUID, remindsMeals: Bool)
        case updateWeightReminderSetting(id: UUID, remindsWeight: Bool)
    }
}

public typealias PendingAccountSettingsWrite = Pending<AccountSettingsWrite>
