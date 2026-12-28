public import Foundation

public struct TimelineSnapshot: Sendable {
    public let today: CalendarDay
    public let timeline: Timeline?
    public let firstDay: CalendarDay
    public let rejectedLines: [RejectedLine]
    public let meals: [MealCard]
    public let conversation: Timeline.Conversation
    public let goalRecords: GoalRecords
    public let currentGoal: CurrentGoal?
    public let subscriptionStanding: SubscriptionStanding?
    public let usualDishCandidates: [UsualDishCandidate]
    public let undelivered: UndeliveredRecords
    public let composerExample: ComposerExample

    public init(
        weightRecords: [WeightRecord], weightTrend: WeightTrend?, initialPull: InitialPull,
        rejectedLines: [RejectedLine], meals: [MealCard], usualDishes: UsualDishes?,
        notices: [Notice], usualWeighingTime: UsualWeighingTime?, goals: [Goal],
        dailyGuides: [DailyGuide], weeklyReviews: [WeeklyReview],
        expenditureEstimates: [ExpenditureEstimate], subscriptionStatus: SubscriptionStatus?,
        undelivered: UndeliveredRecords, conversation: Timeline.Conversation,
        mealFeedbacks: [MealFeedback], showsMealFeedback: Bool?,
        personalNoteReadings: [PersonalNoteReading], personalNotes: [PersonalNote],
        remembering: RememberingSetting,
        today: CalendarDay, now: Date, timeZone: TimeZone
    ) {
        let goalRecords = GoalRecords(
            goals: goals, dailyGuides: dailyGuides, expenditureEstimates: expenditureEstimates,
            weeklyReviews: weeklyReviews, weightTrend: weightTrend, weightRecords: weightRecords)
        let firstDay = Timeline.firstDay(
            startedDay: initialPull.startedDay, weightRecords: weightRecords, today: today)
        self.today = today
        self.undelivered = undelivered
        self.firstDay = firstDay
        self.rejectedLines = rejectedLines
        self.meals = meals
        usualDishCandidates = UsualDishCandidate.candidates(of: usualDishes, among: meals)
        composerExample = ComposerExample(
            mealTimes: meals.map(\.meal).filter { $0.day == today }.map(\.eatenClockTime),
            now: ClockTime(containing: now, in: timeZone))
        self.conversation = conversation
        self.goalRecords = goalRecords
        currentGoal = CurrentGoal(today: today, goals: goals, dailyGuides: dailyGuides)
        subscriptionStanding = subscriptionStatus.map {
            SubscriptionStanding(status: $0, now: now, timeZone: timeZone)
        }
        switch initialPull {
        case .inProgress:
            timeline = nil
        case .completed:
            timeline = Timeline(
                input: Timeline.Input(
                    goalRecords: goalRecords, rejectedLines: rejectedLines, meals: meals,
                    notices: notices, usualWeighingTime: usualWeighingTime,
                    undelivered: undelivered, conversation: conversation,
                    subscriptionNotices: subscriptionStatus.map {
                        SubscriptionNotice.notices(
                            status: $0, now: now, timeZone: timeZone, firstSignInDay: firstDay)
                    } ?? [],
                    mealFeedbacks: mealFeedbacks.map {
                        MealFeedbackItem($0, showsMealFeedback: showsMealFeedback)
                    },
                    personalNoteReadings: PersonalNoteReadingItem.items(
                        personalNoteReadings, notes: personalNotes,
                        sentTexts: conversation.sentTexts, remembering: remembering)),
                firstDay: firstDay, today: today)
        }
    }

    public enum InitialPull: Sendable {
        case inProgress
        case completed(startedDay: CalendarDay?)

        fileprivate var startedDay: CalendarDay? {
            switch self {
            case .inProgress: nil
            case .completed(let startedDay): startedDay
            }
        }
    }

    public var ringWeeks: [RingStrip.Week] {
        if let timeline {
            return RingStrip(timeline: timeline).weeks
        }
        let monday = today.startOfWeek
        return RingStrip(
            timeline: Timeline(
                input: Timeline.Input(
                    goalRecords: GoalRecords(
                        goals: [], dailyGuides: [], expenditureEstimates: [], weeklyReviews: [],
                        weightTrend: nil, weightRecords: []), rejectedLines: [], meals: [],
                    notices: [], usualWeighingTime: nil, undelivered: .none, conversation: .none,
                    subscriptionNotices: []),
                firstDay: monday,
                today: today)
        ).weeks
    }

    public func todayIntake(adding dishes: [UsualDishCandidate]) -> DayIntake? {
        timeline?.days.first { $0.day == today }.map {
            DayIntake(
                food: $0.food, dailyGuide: $0.dailyGuide, adding: dishes.map(\.contents))
        }
    }

    public var weightRecords: [WeightRecord] { goalRecords.weightRecords }

    public var weightTrend: WeightTrend? { goalRecords.weightTrend }

    public var requiresSubscription: Bool {
        subscriptionStanding?.isExpired ?? false
    }

    public var offersUsualDishes: Bool {
        !usualDishCandidates.isEmpty && !requiresSubscription
    }

    public var asksFirstMeal: Bool {
        meals.isEmpty && !requiresSubscription
    }

    public func paywallRequest(from entry: ClientUsageEvent.PaywallEntry) -> PaywallRequest? {
        subscriptionStanding.flatMap {
            PaywallRequest(entry: entry, standing: $0, today: today)
        }
    }

    public var offersGoalSetup: Bool {
        currentGoal == nil && timeline?.goalSetupNotice != nil
    }

    public var goalStatus: GoalStatus {
        GoalStatus(currentGoal: currentGoal?.goal, goals: goalRecords.goals)
    }

    public var goalLink: GoalLinkCapsule? {
        GoalLinkCapsule(status: goalStatus, today: today, weightTrend: weightTrend)
    }

    public var goalOverview: GoalOverview? {
        GoalOverview(today: today, records: goalRecords)
    }

    public func weekRecap(monday: CalendarDay) -> WeekRecap? {
        WeekRecap(weekOf: monday, today: today, records: goalRecords, meals: meals)
    }

    public var weightTrendChart: WeightTrendChart {
        WeightTrendChart(
            weightRecords: weightRecords, trend: weightTrend, firstDay: firstDay, today: today,
            goal: currentGoal?.goal)
    }

    public var weightHistory: [RepresentativeWeight] {
        DailyWeightRecords(weightRecords: weightRecords, firstDay: firstDay).all
    }

    public func mealCard(id: UUID) -> MealCard? {
        meals.first { $0.meal.id == id }
    }

    public func sentText(of card: MealCard) -> SentText? {
        card.meal.sentTextId.flatMap { sentTextId in
            conversation.sentTexts.first { $0.id == sentTextId }
        }
    }
}
