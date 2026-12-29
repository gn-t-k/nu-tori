public import Foundation
public import NuToriCore
import Synchronization

public final class RecordCacheMock: Sendable {
    public init() {}

    public let accountSettingsCache = MemorySingleRecordCache<AccountSettings>()
    public let aiUtteranceCache = MemoryKeyedRecordCache<AiUtterance, UUID>(id: \.id)
    public let amountQuestionCache = MemoryKeyedRecordCache<AmountQuestion, UUID>(id: \.mealId)
    public let dailyGuideCache = MemoryKeyedRecordCache<DailyGuide, UUID>(id: \.id)
    public let dishCache = MemoryKeyedRecordCache<Dish, UUID>(id: \.id)
    public let dishEstimationStatusCache = MemoryKeyedRecordCache<
        DishEstimationStatusSyncing.Status, UUID
    >(id: \.dishId)
    public let expenditureEstimateCache = MemoryKeyedRecordCache<ExpenditureEstimate, UUID>(
        id: \.id)
    public let goalCache = MemoryKeyedRecordCache<Goal, UUID>(id: \.id)
    public let ingredientCache = MemoryKeyedRecordCache<Ingredient, UUID>(id: \.id)
    public let mealCache = MemoryKeyedRecordCache<Meal, UUID>(id: \.id)
    public let mealEstimationStatusCache = MemoryKeyedRecordCache<
        MealEstimationStatusSyncing.Status, UUID
    >(id: \.mealId)
    public let mealFeedbackCache = MemoryKeyedRecordCache<MealFeedback, UUID>(id: \.mealId)
    public let missingMealQuestionCache = MemoryKeyedRecordCache<MissingMealQuestion, UUID>(
        id: \.id)
    public let noticeCache = MemoryKeyedRecordCache<Notice, UUID>(id: \.id)
    public let personalNoteCache = MemoryKeyedRecordCache<PersonalNote, UUID>(id: \.id)
    public let personalNoteReadingCache = MemoryKeyedRecordCache<PersonalNoteReading, UUID>(
        id: \.sentTextId)
    public let sentTextCache = MemoryKeyedRecordCache<SentText, UUID>(id: \.id)
    public let sentTextStatusCache = MemoryKeyedRecordCache<SentTextStatusSyncing.Status, UUID>(
        id: \.sentTextId)
    public let subscriptionStatusCache = MemorySingleRecordCache<SubscriptionStatus>()
    public let usualDishesCache = MemorySingleRecordCache<UsualDishes>()
    public let usualMealTimesCache = MemorySingleRecordCache<UsualMealTimes>()
    public let usualWeighingTimeCache = MemorySingleRecordCache<UsualWeighingTime>()
    public let weeklyReviewCache = MemoryKeyedRecordCache<WeeklyReview, UUID>(id: \.id)
    public let weightRecordCache = MemoryKeyedRecordCache<WeightRecord, UUID>(id: \.id)
    public let weightTrendCache = MemorySingleRecordCache<WeightTrend>()

    public var records: [UUID: WeightRecord] { Self.byId(weightRecordCache.all(), \.id) }

    public var settings: AccountSettings? { accountSettingsCache.read() }

    public var meals: [UUID: Meal] { Self.byId(mealCache.all(), \.id) }

    public var estimationStatuses: [UUID: MealEstimationStatus] {
        Self.byId(mealEstimationStatusCache.all(), \.mealId).mapValues(\.status)
    }

    public var dishes: [UUID: Dish] { Self.byId(dishCache.all(), \.id) }

    public var dishEstimationStatuses: [UUID: DishEstimationStatus] {
        Self.byId(dishEstimationStatusCache.all(), \.dishId).mapValues(\.status)
    }

    public var ingredients: [UUID: Ingredient] { Self.byId(ingredientCache.all(), \.id) }

    public var mealFeedbacks: [UUID: MealFeedback] { Self.byId(mealFeedbackCache.all(), \.mealId) }

    public var notices: [UUID: Notice] { Self.byId(noticeCache.all(), \.id) }

    public var goals: [UUID: Goal] { Self.byId(goalCache.all(), \.id) }

    public var dailyGuides: [UUID: DailyGuide] { Self.byId(dailyGuideCache.all(), \.id) }

    public var expenditureEstimates: [UUID: ExpenditureEstimate] {
        Self.byId(expenditureEstimateCache.all(), \.id)
    }

    public var subscriptionStatus: SubscriptionStatus? { subscriptionStatusCache.read() }

    public var usualDishes: UsualDishes? { usualDishesCache.read() }

    public var usualWeighingTime: UsualWeighingTime? { usualWeighingTimeCache.read() }

    public var weeklyReviews: [UUID: WeeklyReview] { Self.byId(weeklyReviewCache.all(), \.id) }

    public var weightTrend: WeightTrend? { weightTrendCache.read() }

    public var sentTexts: [UUID: SentText] { Self.byId(sentTextCache.all(), \.id) }

    public var sentTextStatuses: [UUID: SentTextStatus] {
        Self.byId(sentTextStatusCache.all(), \.sentTextId).mapValues(\.status)
    }

    public var aiUtterances: [UUID: AiUtterance] { Self.byId(aiUtteranceCache.all(), \.id) }

    public func upsert(_ meal: Meal) {
        mealCache.upsert(meal)
    }

    public func remove(mealId: UUID) {
        mealCache.remove(id: mealId)
    }

    public func write(_ status: MealEstimationStatus, forMealId mealId: UUID) {
        mealEstimationStatusCache.upsert(.init(mealId: mealId, status: status))
    }

    public func upsert(_ dish: Dish) {
        dishCache.upsert(dish)
    }

    public func remove(dishId: UUID) {
        dishCache.remove(id: dishId)
    }

    public func write(_ status: DishEstimationStatus, forDishId dishId: UUID) {
        dishEstimationStatusCache.upsert(.init(dishId: dishId, status: status))
    }

    public func upsert(_ ingredient: Ingredient) {
        ingredientCache.upsert(ingredient)
    }

    public func remove(ingredientId: UUID) {
        ingredientCache.remove(id: ingredientId)
    }

    public func appliedCount(of kind: RecordKindName) -> Int {
        appliedCounts.withLock { $0[kind, default: 0] }
    }

    public func didApply(_ count: Int, forKind kind: RecordKindName) {
        appliedCounts.withLock { $0[kind, default: 0] += count }
    }

    public func clearApplied(forKind kind: RecordKindName) {
        appliedCounts.withLock { $0[kind] = nil }
    }

    private static func byId<Record>(_ records: [Record], _ id: (Record) -> UUID) -> [UUID: Record]
    {
        Dictionary(records.map { (id($0), $0) }, uniquingKeysWith: { _, last in last })
    }

    private let appliedCounts = Mutex<[RecordKindName: Int]>([:])
}
