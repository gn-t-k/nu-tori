public enum AccountSettingsWrite: PendingWriteBody {
    case updateAccountSettings(AccountSettings)

    public static var kindName: RecordKindName { AccountSettingsSyncKind.kindName }

    public var stored: PendingWriteContent {
        switch self {
        case .updateAccountSettings(let settings):
            .updateAccountSettings(id: settings.id, sendsUsageData: settings.sendsUsageData)
        }
    }

    public init?(stored: PendingWriteContent) {
        guard case .updateAccountSettings(let id, let sendsUsageData) = stored else {
            return nil
        }
        self = .updateAccountSettings(AccountSettings(id: id, sendsUsageData: sendsUsageData))
    }
}

public typealias PendingAccountSettingsWrite = Pending<AccountSettingsWrite>
