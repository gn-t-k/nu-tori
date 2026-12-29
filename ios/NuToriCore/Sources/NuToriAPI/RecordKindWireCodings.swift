enum RecordKindWireCodings {
    static let all: [any RecordKindWireCoding] =
        Components.Schemas.RecordKindName.allCases.map(coding(of:))

    static func coding(of kind: Components.Schemas.RecordKindName) -> any RecordKindWireCoding {
        switch kind {
        case .accountSettings: AccountSettingsWireCoding()
        case .aiUtterance: AiUtteranceWireCoding()
        case .amountQuestion: AmountQuestionWireCoding()
        case .dailyGuide: DailyGuideWireCoding()
        case .dish: DishWireCoding()
        case .dishEstimationStatus: DishEstimationStatusWireCoding()
        case .expenditureEstimate: ExpenditureEstimateWireCoding()
        case .goal: GoalWireCoding()
        case .ingredient: IngredientWireCoding()
        case .meal: MealWireCoding()
        case .mealEstimationStatus: MealEstimationStatusWireCoding()
        case .mealFeedback: MealFeedbackWireCoding()
        case .missingMealQuestion: MissingMealQuestionWireCoding()
        case .notice: NoticeWireCoding()
        case .personalNote: PersonalNoteWireCoding()
        case .personalNoteReading: PersonalNoteReadingWireCoding()
        case .sentText: SentTextWireCoding()
        case .sentTextStatus: SentTextStatusWireCoding()
        case .subscriptionStatus: SubscriptionStatusWireCoding()
        case .usualDishes: UsualDishesWireCoding()
        case .usualMealTimes: UsualMealTimesWireCoding()
        case .usualWeighingTime: UsualWeighingTimeWireCoding()
        case .weeklyReview: WeeklyReviewWireCoding()
        case .weightRecord: WeightRecordWireCoding()
        case .weightTrend: WeightTrendWireCoding()
        }
    }

    static func change(wireKind: String, recordId: String, record: some Encodable) -> SyncChange {
        guard let reader = readers[wireKind] else { return .unknown(kind: wireKind) }
        return reader.coding.change(reader.form, recordId: recordId, record: record)
            ?? .unknown(kind: wireKind)
    }

    private static let readers: [String: Reader] = Dictionary(
        uniqueKeysWithValues: all.flatMap { coding in
            SyncChange.WireForm.allCases.map { form in
                (coding.kind.rawValue + form.kindSuffix, Reader(coding: coding, form: form))
            }
        })

    private struct Reader {
        let coding: any RecordKindWireCoding
        let form: SyncChange.WireForm
    }
}
