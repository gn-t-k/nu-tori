public import Foundation

public enum AccountSettingsWrite: PendingWriteBody {
    case updateAccountSettings(AccountSettings)

    public static var kindName: RecordKindName { AccountSettingsSyncKind.kindName }

    public var stored: Stored {
        switch self {
        case .updateAccountSettings(let settings):
            .updateAccountSettings(id: settings.id, sendsUsageData: settings.sendsUsageData)
        }
    }

    public init?(stored: Stored) {
        switch stored {
        case .updateAccountSettings(let id, let sendsUsageData):
            self = .updateAccountSettings(AccountSettings(id: id, sendsUsageData: sendsUsageData))
        }
    }

    public enum Stored: Codable {
        case updateAccountSettings(id: UUID, sendsUsageData: Bool)
    }
}

public typealias PendingAccountSettingsWrite = Pending<AccountSettingsWrite>
