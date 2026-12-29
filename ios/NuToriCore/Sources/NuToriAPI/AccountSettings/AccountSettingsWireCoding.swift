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
        if case .updatePersonalNoteReadingSetting(
            let writeId, let settingsId, let remembersFromConversation) = write
        {
            return .init(
                recordId: settingsId,
                body: .updatePersonalNoteReadingSetting(
                    .init(
                        id: writeId.canonicalString,
                        _type: .updatePersonalNoteReadingSetting,
                        accountSettings: .init(
                            id: settingsId.canonicalString,
                            remembersFromConversation: remembersFromConversation))))
        }
        if case .updateHealthConditionNoteSetting(
            let writeId, let settingsId, let remembersHealthConditions) = write
        {
            return .init(
                recordId: settingsId,
                body: .updateHealthConditionNoteSetting(
                    .init(
                        id: writeId.canonicalString,
                        _type: .updateHealthConditionNoteSetting,
                        accountSettings: .init(
                            id: settingsId.canonicalString,
                            remembersHealthConditions: remembersHealthConditions))))
        }
        if case .updateMealReminderSetting(let writeId, let settingsId, let remindsMeals) = write {
            return .init(
                recordId: settingsId,
                body: .updateMealReminderSetting(
                    .init(
                        id: writeId.canonicalString,
                        _type: .updateMealReminderSetting,
                        accountSettings: .init(
                            id: settingsId.canonicalString, remindsMeals: remindsMeals))))
        }
        if case .updateWeightReminderSetting(let writeId, let settingsId, let remindsWeight) = write
        {
            return .init(
                recordId: settingsId,
                body: .updateWeightReminderSetting(
                    .init(
                        id: writeId.canonicalString,
                        _type: .updateWeightReminderSetting,
                        accountSettings: .init(
                            id: settingsId.canonicalString, remindsWeight: remindsWeight))))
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
                    showsMealFeedback: settings.showsMealFeedback,
                    remembersFromConversation: settings.remembersFromConversation,
                    remembersHealthConditions: settings.remembersHealthConditions,
                    remindsMeals: settings.remindsMeals, remindsWeight: settings.remindsWeight))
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
            if case .updatePersonalNoteReadingSetting(let write) = wire {
                return .updatePersonalNoteReadingSetting(
                    writeId: try uuid(write.id),
                    settingsId: try uuid(write.accountSettings.id),
                    remembersFromConversation: write.accountSettings.remembersFromConversation)
            }
            if case .updateHealthConditionNoteSetting(let write) = wire {
                return .updateHealthConditionNoteSetting(
                    writeId: try uuid(write.id),
                    settingsId: try uuid(write.accountSettings.id),
                    remembersHealthConditions: write.accountSettings.remembersHealthConditions)
            }
            if case .updateMealReminderSetting(let write) = wire {
                return .updateMealReminderSetting(
                    writeId: try uuid(write.id),
                    settingsId: try uuid(write.accountSettings.id),
                    remindsMeals: write.accountSettings.remindsMeals)
            }
            if case .updateWeightReminderSetting(let write) = wire {
                return .updateWeightReminderSetting(
                    writeId: try uuid(write.id),
                    settingsId: try uuid(write.accountSettings.id),
                    remindsWeight: write.accountSettings.remindsWeight)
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
        let remembersFromConversation: Bool?
        let remembersHealthConditions: Bool?
        let remindsMeals: Bool?
        let remindsWeight: Bool?

        var syncedAccountSettings: SyncedAccountSettings? {
            UUID(uuidString: id).map {
                SyncedAccountSettings(
                    id: $0, sendsUsageData: sendsUsageData, showsMealFeedback: showsMealFeedback,
                    remembersFromConversation: remembersFromConversation,
                    remembersHealthConditions: remembersHealthConditions,
                    remindsMeals: remindsMeals, remindsWeight: remindsWeight
                )
            }
        }
    }
}

#if DEBUG
    extension SyncChange.AccountSettingsPayload: Encodable {}
#endif
