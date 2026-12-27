public import Foundation

public enum AccountSettingsWrite: PendingWriteBody {
    case updateAccountSettings(id: UUID, sendsUsageData: Bool)
    case updateMealFeedbackSetting(id: UUID, showsMealFeedback: Bool)

    public static var kindName: RecordKindName { AccountSettingsSyncKind.kindName }

    public var stored: Stored {
        switch self {
        case .updateAccountSettings(let id, let sendsUsageData):
            .updateAccountSettings(id: id, sendsUsageData: sendsUsageData)
        case .updateMealFeedbackSetting(let id, let showsMealFeedback):
            .updateMealFeedbackSetting(id: id, showsMealFeedback: showsMealFeedback)
        }
    }

    public init?(stored: Stored) {
        switch stored {
        case .updateAccountSettings(let id, let sendsUsageData):
            self = .updateAccountSettings(id: id, sendsUsageData: sendsUsageData)
        case .updateMealFeedbackSetting(let id, let showsMealFeedback):
            self = .updateMealFeedbackSetting(id: id, showsMealFeedback: showsMealFeedback)
        }
    }

    public enum Stored: Codable {
        case updateAccountSettings(id: UUID, sendsUsageData: Bool)
        case updateMealFeedbackSetting(id: UUID, showsMealFeedback: Bool)
    }
}

public typealias PendingAccountSettingsWrite = Pending<AccountSettingsWrite>
