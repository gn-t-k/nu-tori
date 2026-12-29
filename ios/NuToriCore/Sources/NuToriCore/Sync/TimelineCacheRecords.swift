public struct TimelineCacheRecords: Equatable, Sendable {
    public private(set) var initialPull = TimelineSnapshot.InitialPull.inProgress
    public private(set) var accountSettings: AccountSettings?
    public private(set) var aiUtterances: [AiUtterance] = []
    public private(set) var amountQuestions: [AmountQuestion] = []
    public private(set) var dailyGuides: [DailyGuide] = []
    public private(set) var dishes: [Dish] = []
    public private(set) var dishEstimationStatuses: [DishEstimationStatusSyncing.Status] = []
    public private(set) var expenditureEstimates: [ExpenditureEstimate] = []
    public private(set) var goals: [Goal] = []
    public private(set) var ingredients: [Ingredient] = []
    public private(set) var meals: [Meal] = []
    public private(set) var mealEstimationStatuses: [MealEstimationStatusSyncing.Status] = []
    public private(set) var mealFeedbacks: [MealFeedback] = []
    public private(set) var missingMealQuestions: [MissingMealQuestion] = []
    public private(set) var notices: [Notice] = []
    public private(set) var personalNotes: [PersonalNote] = []
    public private(set) var personalNoteReadings: [PersonalNoteReading] = []
    public private(set) var sentTexts: [SentText] = []
    public private(set) var sentTextStatuses: [SentTextStatusSyncing.Status] = []
    public private(set) var subscriptionStatus: SubscriptionStatus?
    public private(set) var usualDishes: UsualDishes?
    public private(set) var usualWeighingTime: UsualWeighingTime?
    public private(set) var weeklyReviews: [WeeklyReview] = []
    public private(set) var weightRecords: [WeightRecord] = []
    public private(set) var weightTrend: WeightTrend?

    public var timelineRecords: TimelineRecords {
        TimelineRecords(
            meals: meals, mealEstimationStatuses: mealEstimationStatuses, dishes: dishes,
            dishEstimationStatuses: dishEstimationStatuses, ingredients: ingredients,
            sentTexts: sentTexts, sentTextStatuses: sentTextStatuses, replies: aiUtterances)
    }

    static let beforeInitialPull = TimelineCacheRecords()

    enum Reading: Sendable {
        case initialPullInProgress
        case unchanged
        case changed(TimelineCacheRecords)
    }

    @concurrent static func reading(
        _ kinds: Set<RecordKindName>, over current: TimelineCacheRecords?, holdsOthers: Bool,
        from store: any SyncBox & RecordCacheReading
    ) async throws -> Reading {
        guard let state = try await store.syncState(),
            let initialPull = TimelineSnapshot.InitialPull(state)
        else {
            return .initialPullInProgress
        }
        var read = current ?? .beforeInitialPull
        // 出すのを待っている種類があるうちに見せる日を広げると、まだ読み直していない日が欠けて見える
        if read.initialPull == .inProgress || !holdsOthers {
            read.initialPull = initialPull
        }
        for kind in kinds {
            try await read.reread(kind, from: store)
        }
        return read == current ? .unchanged : .changed(read)
    }

    private init() {}

    @concurrent private mutating func reread(
        _ kind: RecordKindName, from store: any RecordCacheReading
    ) async throws {
        switch kind {
        case .accountSettings: accountSettings = try await store.accountSettings()
        case .aiUtterance:
            aiUtterances = try await store.read(AiUtteranceSyncing.self) { try $0.all() }
        case .amountQuestion: amountQuestions = try await store.amountQuestions()
        case .dailyGuide: dailyGuides = try await store.dailyGuides()
        case .dish: dishes = try await store.dishes()
        case .dishEstimationStatus:
            dishEstimationStatuses = try await store.read(DishEstimationStatusSyncing.self) {
                try $0.all()
            }
        case .expenditureEstimate:
            expenditureEstimates = try await store.read(ExpenditureEstimateSyncing.self) {
                try $0.all()
            }
        case .goal: goals = try await store.goals()
        case .ingredient: ingredients = try await store.ingredients()
        case .meal: meals = try await store.meals()
        case .mealEstimationStatus:
            mealEstimationStatuses = try await store.read(MealEstimationStatusSyncing.self) {
                try $0.all()
            }
        case .mealFeedback: mealFeedbacks = try await store.mealFeedbacks()
        case .missingMealQuestion:
            missingMealQuestions = try await store.missingMealQuestions()
        case .notice: notices = try await store.notices()
        case .personalNote: personalNotes = try await store.personalNotes()
        case .personalNoteReading: personalNoteReadings = try await store.personalNoteReadings()
        case .sentText: sentTexts = try await store.sentTexts()
        case .sentTextStatus:
            sentTextStatuses = try await store.read(SentTextStatusSyncing.self) { try $0.all() }
        case .subscriptionStatus: subscriptionStatus = try await store.subscriptionStatus()
        case .usualDishes:
            usualDishes = try await store.read(UsualDishesSyncing.self) { try $0.read() }
        case .usualMealTimes: break
        case .usualWeighingTime: usualWeighingTime = try await store.usualWeighingTime()
        case .weeklyReview:
            weeklyReviews = try await store.read(WeeklyReviewSyncing.self) { try $0.all() }
        case .weightRecord: weightRecords = try await store.weightRecords()
        case .weightTrend:
            weightTrend = try await store.read(WeightTrendSyncing.self) { try $0.read() }
        }
    }
}
