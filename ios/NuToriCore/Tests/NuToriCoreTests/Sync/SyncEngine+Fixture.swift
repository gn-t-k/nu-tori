import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport

extension SyncEngine {
    static let fixtureNow = Date(timeIntervalSince1970: 1_767_225_600)
    static let fixtureAccountId = "5b1f2c1e-3a58-4d5b-9c0e-8f7a6d5c4b3a"

    static func fixture(
        store: SyncBoxMock<RecordCacheMock>,
        transport: ClientTransportMock,
        accountId: String = fixtureAccountId,
        readableKinds: Set<RecordKindName> = [.weightRecord],
        errorReporting: ErrorReportingSessionMock = .ok(),
        weightHealthExport: any WeightHealthExport = WeightHealthExportMock.unresponsive(),
        nutritionHealthExport: any NutritionHealthExport = NutritionHealthExportMock.unresponsive(),
        mealPhotos: MealPhotos = .fixture()
    ) -> SyncEngine {
        SyncEngine(
            store: store,
            client: NuToriAPIClient(
                serverURL: URL(string: "https://api.example")!,
                transport: transport,
                appBuildGate: .sample,
                sessionToken: { "session-1" }
            ),
            accountId: accountId,
            device: SyncDevice(
                deviceId: UUID(uuidString: "00000000-0000-4000-8000-0000000000d1")!,
                appVersion: "1.0.0",
                osVersion: "26.0"
            ),
            timeZone: { TimeZone(identifier: "Asia/Tokyo")! },
            now: { fixtureNow },
            readableKinds: readableKinds,
            errorReporting: errorReporting,
            weightHealthExport: weightHealthExport,
            nutritionHealthExport: nutritionHealthExport,
            mealPhotos: mealPhotos
        )
    }
}

extension PendingWeightRecordWrite {
    static func creating(_ record: WeightRecord, ageSeconds: TimeInterval = 0)
        -> PendingWeightRecordWrite
    {
        PendingWeightRecordWrite(
            writeId: UUID(),
            enqueuedAt: SyncEngine.fixtureNow.addingTimeInterval(-ageSeconds),
            write: .createWeightRecord(record)
        )
    }

    static func correcting(_ record: WeightRecord) -> PendingWeightRecordWrite {
        PendingWeightRecordWrite(
            writeId: UUID(),
            enqueuedAt: SyncEngine.fixtureNow,
            write: .correctWeightRecord(record)
        )
    }
}

extension AccountSettings {
    static func fixture(
        sendsUsageData: Bool, showsMealFeedback: Bool? = nil,
        remembersFromConversation: Bool? = nil, remembersHealthConditions: Bool? = nil,
        remindsMeals: Bool? = nil,
        remindsWeight: Bool? = nil
    ) -> AccountSettings {
        AccountSettings(
            id: AccountSettings.id(forAccountId: SyncEngine.fixtureAccountId),
            sendsUsageData: sendsUsageData, showsMealFeedback: showsMealFeedback,
            remembersFromConversation: remembersFromConversation,
            remembersHealthConditions: remembersHealthConditions, remindsMeals: remindsMeals,
            remindsWeight: remindsWeight
        )
    }
}

extension AccountSettingsWrite {
    static func updatingUsageData(_ sendsUsageData: Bool) -> AccountSettingsWrite {
        .updateAccountSettings(
            id: AccountSettings.id(forAccountId: SyncEngine.fixtureAccountId),
            sendsUsageData: sendsUsageData)
    }

    static func updatingMealFeedback(_ showsMealFeedback: Bool) -> AccountSettingsWrite {
        .updateMealFeedbackSetting(
            id: AccountSettings.id(forAccountId: SyncEngine.fixtureAccountId),
            showsMealFeedback: showsMealFeedback)
    }

    static func updatingPersonalNoteReading(_ remembersFromConversation: Bool)
        -> AccountSettingsWrite
    {
        .updatePersonalNoteReadingSetting(
            id: AccountSettings.id(forAccountId: SyncEngine.fixtureAccountId),
            remembersFromConversation: remembersFromConversation)
    }

    static func updatingHealthConditionNote(_ remembersHealthConditions: Bool)
        -> AccountSettingsWrite
    {
        .updateHealthConditionNoteSetting(
            id: AccountSettings.id(forAccountId: SyncEngine.fixtureAccountId),
            remembersHealthConditions: remembersHealthConditions)
    }

    static func updatingMealReminder(_ remindsMeals: Bool) -> AccountSettingsWrite {
        .updateMealReminderSetting(
            id: AccountSettings.id(forAccountId: SyncEngine.fixtureAccountId),
            remindsMeals: remindsMeals)
    }

    static func updatingWeightReminder(_ remindsWeight: Bool) -> AccountSettingsWrite {
        .updateWeightReminderSetting(
            id: AccountSettings.id(forAccountId: SyncEngine.fixtureAccountId),
            remindsWeight: remindsWeight)
    }
}

extension SyncState {
    static func fixture(
        afterSequence: Int = 0,
        hasCompletedInitialPull: Bool = false,
        readableKinds: Set<RecordKindName> = [.weightRecord],
        readingVersion: Int = SyncState.currentReadingVersion,
        awaitedHistory: SyncState.AwaitedHistory? = nil,
        completeFrom: String? = nil
    ) -> SyncState {
        SyncState(
            afterSequence: afterSequence,
            hasCompletedInitialPull: hasCompletedInitialPull,
            readableKinds: readableKinds,
            startedOn: nil,
            readingVersion: readingVersion,
            awaitedHistory: awaitedHistory,
            completeFrom: completeFrom
        )
    }
}
