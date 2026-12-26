import Foundation

struct AccountSettingsWireCoding: RecordKindWriteWireCoding {
    let kind = Components.Schemas.RecordKindName.accountSettings

    var writes: (any RecordKindWriteWireCoding)? { self }

    func change(_ form: SyncChange.WireForm, recordId: String, record: some Encodable)
        -> SyncChange?
    {
        switch form {
        case .value:
            (try? record.decoded(as: SyncChange.AccountSettingsPayload.self).syncedAccountSettings)
                .map { .accountSettings($0) }
        case .deletion, .absence: nil
        }
    }

    func wire(of write: SyncWrite) -> SyncWrite.Wire? {
        if case .updateAccountSettings(let writeId, let settingsId, let sendsUsageData) = write {
            return .init(
                recordId: settingsId,
                body: .updateAccountSettings(
                    .init(
                        id: writeId.canonicalString,
                        _type: .updateAccountSettings,
                        accountSettings: .init(
                            id: settingsId.canonicalString, sendsUsageData: sendsUsageData))))
        }
        if case .updateMealFeedbackSetting(let writeId, let settingsId, let showsMealFeedback) =
            write
        {
            return .init(
                recordId: settingsId,
                body: .updateMealFeedbackSetting(
                    .init(
                        id: writeId.canonicalString,
                        _type: .updateMealFeedbackSetting,
                        accountSettings: .init(
                            id: settingsId.canonicalString, showsMealFeedback: showsMealFeedback))))
        }
        return nil
    }

    #if DEBUG
        func wire(of change: SyncChange) -> SyncChange.Wire? {
            guard case .accountSettings(let settings) = change else { return nil }
            return .value(
                id: settings.id,
                record: SyncChange.AccountSettingsPayload(
                    id: settings.id.canonicalString, sendsUsageData: settings.sendsUsageData,
                    showsMealFeedback: settings.showsMealFeedback))
        }

        func sentWrite(_ wire: Components.Schemas.SyncWrite) throws -> SyncWrite? {
            if case .updateAccountSettings(let write) = wire {
                return .updateAccountSettings(
                    writeId: try uuid(write.id),
                    settingsId: try uuid(write.accountSettings.id),
                    sendsUsageData: write.accountSettings.sendsUsageData)
            }
            if case .updateMealFeedbackSetting(let write) = wire {
                return .updateMealFeedbackSetting(
                    writeId: try uuid(write.id),
                    settingsId: try uuid(write.accountSettings.id),
                    showsMealFeedback: write.accountSettings.showsMealFeedback)
            }
            return nil
        }
    #endif
}

extension SyncChange {
    struct AccountSettingsPayload: Decodable {
        let id: String
        let sendsUsageData: Bool
        let showsMealFeedback: Bool?

        var syncedAccountSettings: SyncedAccountSettings? {
            UUID(uuidString: id).map {
                SyncedAccountSettings(
                    id: $0, sendsUsageData: sendsUsageData, showsMealFeedback: showsMealFeedback)
            }
        }
    }
}

#if DEBUG
    extension SyncChange.AccountSettingsPayload: Encodable {}
#endif
