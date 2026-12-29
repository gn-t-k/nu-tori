public import Foundation

public protocol RecordCacheReading: Sendable {
    func read<Syncing: CacheApplying, Value: Sendable>(
        _ kind: Syncing.Type,
        _ body: @Sendable (Syncing.Cache) throws -> Value
    ) async throws -> Value
}

extension RecordCacheReading {
    public func weightRecord(id: UUID) async throws -> WeightRecord? {
        try await read(WeightRecordSyncing.self) { try $0.record(id: id) }
    }

    public func weightRecords() async throws -> [WeightRecord] {
        try await read(WeightRecordSyncing.self) { try $0.all() }
    }

    public func accountSettings() async throws -> AccountSettings? {
        try await read(AccountSettingsSyncKind.self) { try $0.read() }
    }

    public func mealEstimationStatuses() async throws -> [UUID: MealEstimationStatus] {
        try await read(MealEstimationStatusSyncing.self) {
            try $0.all().statusesByParentId()
        }
    }

    public func meals() async throws -> [Meal] {
        try await read(MealSyncing.self) { try $0.all() }
    }

    public func mealFeedbacks() async throws -> [MealFeedback] {
        try await read(MealFeedbackSyncing.self) { try $0.all() }
    }

    public func amountQuestions() async throws -> [AmountQuestion] {
        try await read(AmountQuestionSyncing.self) { try $0.all() }
    }

    public func missingMealQuestions() async throws -> [MissingMealQuestion] {
        try await read(MissingMealQuestionSyncing.self) { try $0.all() }
    }

    public func dishes() async throws -> [Dish] {
        try await read(DishSyncing.self) { try $0.all() }
    }

    public func dishEstimationStatuses() async throws -> [UUID: DishEstimationStatus] {
        try await read(DishEstimationStatusSyncing.self) {
            try $0.all().statusesByParentId()
        }
    }

    public func ingredients() async throws -> [Ingredient] {
        try await read(IngredientSyncing.self) { try $0.all() }
    }

    public func personalNotes() async throws -> [PersonalNote] {
        try await read(PersonalNoteSyncing.self) { try $0.all() }
    }

    public func personalNoteReadings() async throws -> [PersonalNoteReading] {
        try await read(PersonalNoteReadingSyncing.self) { try $0.all() }
    }

    public func notices() async throws -> [Notice] {
        try await read(NoticeSyncing.self) { try $0.all() }
    }

    public func goals() async throws -> [Goal] {
        try await read(GoalSyncing.self) { try $0.all() }
    }

    public func dailyGuides() async throws -> [DailyGuide] {
        try await read(DailyGuideSyncing.self) { try $0.all() }
    }

    public func subscriptionStatus() async throws -> SubscriptionStatus? {
        try await read(SubscriptionStatusSyncing.self) { try $0.read() }
    }

    public func usualMealTimes() async throws -> UsualMealTimes? {
        try await read(UsualMealTimesSyncing.self) { try $0.read() }
    }

    public func usualWeighingTime() async throws -> UsualWeighingTime? {
        try await read(UsualWeighingTimeSyncing.self) { try $0.read() }
    }

    public func aiUtterance(id: UUID) async throws -> AiUtterance? {
        try await read(AiUtteranceSyncing.self) { try $0.record(id: id) }
    }

    public func sentTexts() async throws -> [SentText] {
        try await read(SentTextSyncing.self) { try $0.all() }
    }

    public func sentTextStatuses() async throws -> [UUID: SentTextStatus] {
        try await read(SentTextStatusSyncing.self) {
            try $0.all().statusesByParentId()
        }
    }
}
