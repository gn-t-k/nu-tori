public protocol RecordCachePorts<Cache>: Sendable {
    associatedtype Cache

    func accountSettings(in cache: Cache) -> AccountSettingsSyncKind.Cache

    func aiUtterance(in cache: Cache) -> AiUtteranceSyncing.Cache

    func amountQuestion(in cache: Cache) -> AmountQuestionSyncing.Cache

    func dailyGuide(in cache: Cache) -> DailyGuideSyncing.Cache

    func dish(in cache: Cache) -> DishSyncing.Cache

    func dishEstimationStatus(in cache: Cache) -> DishEstimationStatusSyncing.Cache

    func expenditureEstimate(in cache: Cache) -> ExpenditureEstimateSyncing.Cache

    func goal(in cache: Cache) -> GoalSyncing.Cache

    func ingredient(in cache: Cache) -> IngredientSyncing.Cache

    func meal(in cache: Cache) -> MealSyncing.Cache

    func mealEstimationStatus(in cache: Cache) -> MealEstimationStatusSyncing.Cache

    func mealFeedback(in cache: Cache) -> MealFeedbackSyncing.Cache

    func missingMealQuestion(in cache: Cache) -> MissingMealQuestionSyncing.Cache

    func notice(in cache: Cache) -> NoticeSyncing.Cache

    func personalNote(in cache: Cache) -> PersonalNoteSyncing.Cache

    func personalNoteReading(in cache: Cache) -> PersonalNoteReadingSyncing.Cache

    func sentText(in cache: Cache) -> SentTextSyncing.Cache

    func sentTextStatus(in cache: Cache) -> SentTextStatusSyncing.Cache

    func subscriptionStatus(in cache: Cache) -> SubscriptionStatusSyncing.Cache

    func usualDishes(in cache: Cache) -> UsualDishesSyncing.Cache

    func usualMealTimes(in cache: Cache) -> UsualMealTimesSyncing.Cache

    func usualWeighingTime(in cache: Cache) -> UsualWeighingTimeSyncing.Cache

    func weeklyReview(in cache: Cache) -> WeeklyReviewSyncing.Cache

    func weightRecord(in cache: Cache) -> WeightRecordSyncing.Cache

    func weightTrend(in cache: Cache) -> WeightTrendSyncing.Cache
}

extension RecordKindRegistry {
    public init(ports: some RecordCachePorts<Cache>) {
        self.init([
            PortedRecordKind(AccountSettingsSyncKind()) { ports.accountSettings(in: $0) },
            PortedRecordKind(AiUtteranceSyncing()) { ports.aiUtterance(in: $0) },
            PortedRecordKind(AmountQuestionSyncing()) { ports.amountQuestion(in: $0) },
            PortedRecordKind(DailyGuideSyncing()) { ports.dailyGuide(in: $0) },
            PortedRecordKind(DishSyncing()) { ports.dish(in: $0) },
            PortedRecordKind(DishEstimationStatusSyncing()) { ports.dishEstimationStatus(in: $0) },
            PortedRecordKind(ExpenditureEstimateSyncing()) { ports.expenditureEstimate(in: $0) },
            PortedRecordKind(GoalSyncing()) { ports.goal(in: $0) },
            PortedRecordKind(IngredientSyncing()) { ports.ingredient(in: $0) },
            PortedRecordKind(MealSyncing()) { ports.meal(in: $0) },
            PortedRecordKind(MealEstimationStatusSyncing()) { ports.mealEstimationStatus(in: $0) },
            PortedRecordKind(MealFeedbackSyncing()) { ports.mealFeedback(in: $0) },
            PortedRecordKind(MissingMealQuestionSyncing()) { ports.missingMealQuestion(in: $0) },
            PortedRecordKind(NoticeSyncing()) { ports.notice(in: $0) },
            PortedRecordKind(PersonalNoteSyncing()) { ports.personalNote(in: $0) },
            PortedRecordKind(PersonalNoteReadingSyncing()) { ports.personalNoteReading(in: $0) },
            PortedRecordKind(SentTextSyncing()) { ports.sentText(in: $0) },
            PortedRecordKind(SentTextStatusSyncing()) { ports.sentTextStatus(in: $0) },
            PortedRecordKind(SubscriptionStatusSyncing()) { ports.subscriptionStatus(in: $0) },
            PortedRecordKind(UsualDishesSyncing()) { ports.usualDishes(in: $0) },
            PortedRecordKind(UsualMealTimesSyncing()) { ports.usualMealTimes(in: $0) },
            PortedRecordKind(UsualWeighingTimeSyncing()) { ports.usualWeighingTime(in: $0) },
            PortedRecordKind(WeeklyReviewSyncing()) { ports.weeklyReview(in: $0) },
            PortedRecordKind(WeightRecordSyncing()) { ports.weightRecord(in: $0) },
            PortedRecordKind(WeightTrendSyncing()) { ports.weightTrend(in: $0) },
        ])
    }
}
