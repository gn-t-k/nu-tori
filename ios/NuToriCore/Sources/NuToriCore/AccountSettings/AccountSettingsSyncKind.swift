import Foundation
public import NuToriAPI

public struct AccountSettingsSyncKind: CacheApplying, RecordKindWrites {
    public static let kindName = RecordKindName.accountSettings

    public init() {}

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { self }

    public func syncWrite(for entry: PendingEntry) throws -> SyncWrite {
        let pending = try PendingAccountSettingsWrite(entry: entry)
        switch pending.write {
        case .updateAccountSettings(let id, let sendsUsageData):
            return .updateAccountSettings(
                writeId: pending.writeId, settingsId: id, sendsUsageData: sendsUsageData)
        case .updateMealFeedbackSetting(let id, let showsMealFeedback):
            return .updateMealFeedbackSetting(
                writeId: pending.writeId, settingsId: id, showsMealFeedback: showsMealFeedback)
        case .updatePersonalNoteReadingSetting(let id, let remembersFromConversation):
            return .updatePersonalNoteReadingSetting(
                writeId: pending.writeId, settingsId: id,
                remembersFromConversation: remembersFromConversation)
        case .updateHealthConditionNoteSetting(let id, let remembersHealthConditions):
            return .updateHealthConditionNoteSetting(
                writeId: pending.writeId, settingsId: id,
                remembersHealthConditions: remembersHealthConditions)
        case .updateMealReminderSetting(let id, let remindsMeals):
            return .updateMealReminderSetting(
                writeId: pending.writeId, settingsId: id, remindsMeals: remindsMeals)
        case .updateWeightReminderSetting(let id, let remindsWeight):
            return .updateWeightReminderSetting(
                writeId: pending.writeId, settingsId: id, remindsWeight: remindsWeight)
        }
    }

    public func undeliveredRecords(of entry: PendingEntry) -> [UndeliveredRecords.Record] {
        []
    }

    public func rejection(
        of entry: PendingEntry,
        reason: SyncWriteResult.RejectionReason,
        current: SyncWriteResult.Current?,
        shown: ShownRecords
    ) throws -> KindRejection {
        KindRejection.none
    }

    public func keepingUnsent(
        over changes: [SyncChange], unsentEntries: () throws -> [PendingEntry]
    ) throws -> [SyncChange] {
        guard var settings = Self.latestSettings(in: changes) else { return changes }
        for entry in try unsentEntries() {
            if entry.kind == name, let unsent = try? PendingAccountSettingsWrite(entry: entry) {
                settings = unsent.write.applied(to: settings)
            } else if entry.kind == PersonalNoteReadingSyncing.kindName,
                let unsent = try? PendingPersonalNoteReadingWrite(entry: entry),
                case .answerQuestion(_, _, remembers: false) = unsent.write
            {
                settings.remembersHealthConditions = false
            }
        }
        return [.accountSettings(SyncedAccountSettings(settings))]
    }

    public func saving(_ settings: AccountSettings, enqueuing write: PendingAccountSettingsWrite)
        throws
        -> SyncBoxResult
    {
        SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: [.accountSettings(SyncedAccountSettings(settings))]
        )
    }

    public func apply(_ changes: [SyncChange], to cache: any SingleRecordCache<AccountSettings>)
        throws
    {
        if let settings = Self.latestSettings(in: changes) {
            try cache.write(settings)
        }
    }

    public func erase(_ cache: any SingleRecordCache<AccountSettings>) throws {
        try cache.clear()
    }

    public static func latestSettings(in changes: [SyncChange]) -> AccountSettings? {
        changes.reduce(nil) { latest, change in
            if case .accountSettings(let settings) = change {
                AccountSettings(
                    id: settings.id, sendsUsageData: settings.sendsUsageData,
                    showsMealFeedback: settings.showsMealFeedback,
                    remembersFromConversation: settings.remembersFromConversation,
                    remembersHealthConditions: settings.remembersHealthConditions,
                    remindsMeals: settings.remindsMeals, remindsWeight: settings.remindsWeight)
            } else {
                latest
            }
        }
    }
}

extension SyncedAccountSettings {
    init(_ settings: AccountSettings) {
        self.init(
            id: settings.id, sendsUsageData: settings.sendsUsageData,
            showsMealFeedback: settings.showsMealFeedback,
            remembersFromConversation: settings.remembersFromConversation,
            remembersHealthConditions: settings.remembersHealthConditions,
            remindsMeals: settings.remindsMeals, remindsWeight: settings.remindsWeight)
    }
}
