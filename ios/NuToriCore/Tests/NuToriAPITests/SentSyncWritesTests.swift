import Foundation
import NuToriTestSupport
import Testing

@testable import NuToriAPI

@Suite("送り待ちを送った本文の読み口")
struct SentSyncWritesTests {
    @Suite("どの種類の書き込みも送ったとき")
    struct AllKinds {
        let writes: [SyncWrite]
        let transport: ClientTransportMock
        let client: NuToriAPIClient

        init() throws {
            let recordId = try #require(UUID(uuidString: "00000000-0000-4000-8000-0000000000b1"))
            let noticeId = try #require(UUID(uuidString: "00000000-0000-5000-8000-0000000000a1"))
            let tokyo = try #require(TimeZone(identifier: "Asia/Tokyo"))
            writes = [
                .createWeightRecord(
                    writeId: UUID(),
                    record: .fixture(
                        imported: .init(
                            sourceAppName: "Withings", sourceBundleId: "com.withings.wiScaleNG",
                            healthKitSampleId: UUID(),
                            bodyFat: .init(percentage: 18.5, healthKitSampleId: UUID())))),
                .updateWeightRecord(writeId: UUID(), correction: .fixture()),
                .sourceDeletedWeightRecord(writeId: UUID(), weightRecordId: recordId),
                .updateAccountSettings(
                    writeId: UUID(), settingsId: UUID(), sendsUsageData: true),
                .updateMealFeedbackSetting(
                    writeId: UUID(), settingsId: UUID(), showsMealFeedback: false),
                .updatePersonalNoteReadingSetting(
                    writeId: UUID(), settingsId: UUID(), remembersFromConversation: false),
                .updateHealthConditionNoteSetting(
                    writeId: UUID(), settingsId: UUID(), remembersHealthConditions: false),
                .updateMealReminderSetting(
                    writeId: UUID(), settingsId: UUID(), remindsMeals: false),
                .updateWeightReminderSetting(
                    writeId: UUID(), settingsId: UUID(), remindsWeight: false),
                .createMeal(writeId: UUID(), meal: try .fixture(), sentText: nil),
                .createUsualDishMeal(writeId: UUID(), meal: try .fixture()),
                .updateMeal(
                    writeId: UUID(), mealId: UUID(),
                    eatenAt: Date(timeIntervalSince1970: 1_767_229_200)),
                .deleteMeal(writeId: UUID(), mealId: UUID()),
                .retryMealEstimation(writeId: UUID(), mealId: UUID()),
                .createDish(
                    writeId: UUID(),
                    dish: NewDish(id: UUID(), mealId: UUID(), name: "味噌汁", positionInMeal: 2)),
                .deleteDish(writeId: UUID(), dishId: UUID()),
                .updateDish(
                    writeId: UUID(),
                    correction: DishCorrection(
                        id: UUID(), name: "親子丼",
                        quantity: .init(
                            value: 1.5,
                            proportionedIngredients: [
                                .init(ingredientId: UUID(), quantity: 120)
                            ]))),
                .updateDish(
                    writeId: UUID(),
                    correction: DishCorrection(id: UUID(), name: "味噌汁", quantity: nil)),
                .updateIngredient(writeId: UUID(), ingredientId: UUID(), quantity: 150),
                .enterIngredient(
                    writeId: UUID(),
                    ingredient: NewIngredient(
                        id: UUID(), dishId: UUID(), name: "親子丼", quantity: 1, unit: "杯",
                        nutrients: ["energy_kcal": 720, "protein_g": 30.5], positionInDish: 0,
                        replacedIngredientIds: [UUID(), UUID()])),
                .deleteIngredient(writeId: UUID(), ingredientId: UUID()),
                .estimateDishIngredient(
                    writeId: UUID(), dishId: UUID(), name: "ゆで卵", amount: "1個"),
                .estimateDishIngredient(
                    writeId: UUID(), dishId: UUID(), name: "ゆで卵", amount: nil),
                .createNotice(
                    writeId: UUID(),
                    notice: NewNotice(
                        id: noticeId, noticeType: .missedWeightRecord(targetOn: "2026-01-01"),
                        issuedAt: Date(timeIntervalSince1970: 1_767_225_600), timeZone: tokyo)),
                .respondNotice(
                    writeId: UUID(), noticeId: noticeId,
                    response: SyncedNotice.Response(
                        respondedAt: Date(timeIntervalSince1970: 1_767_229_200), timeZone: tokyo)),
                .createSentText(
                    writeId: UUID(),
                    sentText: SyncedSentText(
                        id: recordId, body: "昼に親子丼",
                        sentAt: Date(timeIntervalSince1970: 1_767_229_200), timeZone: tokyo)),
                .resendSentTextAsConversation(writeId: UUID(), sentTextId: recordId),
                .resendSentText(writeId: UUID(), sentTextId: recordId),
                .recordPhotoConversationAsMeal(writeId: UUID(), sentTextId: recordId),
                .createPersonalNote(
                    writeId: UUID(), personalNoteId: recordId, body: "えびは食べられない"),
                .updatePersonalNote(
                    writeId: UUID(), personalNoteId: recordId, body: "えびは苦手"),
                .deletePersonalNote(writeId: UUID(), personalNoteId: recordId),
                .answerPersonalNoteQuestion(
                    writeId: UUID(), sentTextId: recordId, changeId: UUID(), remembers: true),
                .undoPersonalNoteChange(
                    writeId: UUID(), sentTextId: recordId, changeId: UUID()),
                .undoMealCorrections(writeId: UUID(), aiUtteranceId: recordId),
                .answerAmountQuestion(writeId: UUID(), mealId: UUID(), grams: 300),
                .answerMissingMealQuestion(
                    writeId: UUID(), questionId: UUID(), answer: .skipped),
            ]
            transport = .sync()
            client = NuToriAPIClient(
                serverURL: URL(string: "https://api.example")!,
                transport: transport,
                appBuildGate: .sample,
                sessionToken: { "session-1" }
            )
        }

        @Test("書き込みのどの case も、送る書き込みに入っていること")
        func coversEveryWriteCase() {
            #expect(Set(writes.map(SyncWriteCase.init)) == Set(SyncWriteCase.allCases))
        }

        @Test("送った書き込みと端末の状態と送り切った印を、送る前の型に戻して読むこと")
        func readsBackAsSent() async throws {
            _ = try await client.pushSyncWrites(
                writes, isFinalBatch: false, clientState: .fixture())

            let sent = try #require(try transport.pushBodies.first)
            #expect(sent.writes == writes)
            #expect(sent.clientState == .fixture())
            #expect(!sent.isFinalBatch)
        }
    }
}

private enum SyncWriteCase: CaseIterable {
    case createWeightRecord
    case updateWeightRecord
    case sourceDeletedWeightRecord
    case updateAccountSettings
    case updateMealFeedbackSetting
    case updatePersonalNoteReadingSetting
    case updateHealthConditionNoteSetting
    case updateMealReminderSetting
    case updateWeightReminderSetting
    case createMeal
    case createUsualDishMeal
    case updateMeal
    case deleteMeal
    case retryMealEstimation
    case createDish
    case deleteDish
    case updateDish
    case updateIngredient
    case enterIngredient
    case deleteIngredient
    case estimateDishIngredient
    case createNotice
    case respondNotice
    case createSentText
    case resendSentTextAsConversation
    case resendSentText
    case recordPhotoConversationAsMeal
    case createPersonalNote
    case updatePersonalNote
    case deletePersonalNote
    case answerPersonalNoteQuestion
    case undoPersonalNoteChange
    case undoMealCorrections
    case answerAmountQuestion
    case answerMissingMealQuestion

    init(_ write: SyncWrite) {
        switch write {
        case .createWeightRecord: self = .createWeightRecord
        case .updateWeightRecord: self = .updateWeightRecord
        case .sourceDeletedWeightRecord: self = .sourceDeletedWeightRecord
        case .updateAccountSettings: self = .updateAccountSettings
        case .updateMealFeedbackSetting: self = .updateMealFeedbackSetting
        case .updatePersonalNoteReadingSetting: self = .updatePersonalNoteReadingSetting
        case .updateHealthConditionNoteSetting: self = .updateHealthConditionNoteSetting
        case .updateMealReminderSetting: self = .updateMealReminderSetting
        case .updateWeightReminderSetting: self = .updateWeightReminderSetting
        case .createMeal: self = .createMeal
        case .createUsualDishMeal: self = .createUsualDishMeal
        case .updateMeal: self = .updateMeal
        case .deleteMeal: self = .deleteMeal
        case .retryMealEstimation: self = .retryMealEstimation
        case .createDish: self = .createDish
        case .deleteDish: self = .deleteDish
        case .updateDish: self = .updateDish
        case .updateIngredient: self = .updateIngredient
        case .enterIngredient: self = .enterIngredient
        case .deleteIngredient: self = .deleteIngredient
        case .estimateDishIngredient: self = .estimateDishIngredient
        case .createNotice: self = .createNotice
        case .respondNotice: self = .respondNotice
        case .createSentText: self = .createSentText
        case .resendSentTextAsConversation: self = .resendSentTextAsConversation
        case .resendSentText: self = .resendSentText
        case .recordPhotoConversationAsMeal: self = .recordPhotoConversationAsMeal
        case .createPersonalNote: self = .createPersonalNote
        case .updatePersonalNote: self = .updatePersonalNote
        case .deletePersonalNote: self = .deletePersonalNote
        case .answerPersonalNoteQuestion: self = .answerPersonalNoteQuestion
        case .undoPersonalNoteChange: self = .undoPersonalNoteChange
        case .undoMealCorrections: self = .undoMealCorrections
        case .answerAmountQuestion: self = .answerAmountQuestion
        case .answerMissingMealQuestion: self = .answerMissingMealQuestion
        }
    }
}
