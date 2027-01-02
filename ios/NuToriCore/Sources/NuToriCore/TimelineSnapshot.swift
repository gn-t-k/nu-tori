public import Foundation

public struct TimelineSnapshot: Sendable {
    public let today: CalendarDay
    public let timeline: Timeline?
    public let firstDay: CalendarDay
    private let completeFrom: CalendarDay?
    private let hasAllRecords: Bool
    private let missingMealAnswers: [MealSlot: MissingMealQuestion.Answer]
    public let rejectedLines: [RejectedLine]
    public let meals: [MealCard]
    public let conversation: Timeline.Conversation
    public let goalRecords: GoalRecords
    public let currentGoal: CurrentGoal?
    public let subscriptionStanding: SubscriptionStanding?
    public let usualDishCandidates: [UsualDishCandidate]
    public let undelivered: UndeliveredRecords
    public let amountQuestionsByMealId: [UUID: AmountQuestionItem]

    public init(
        weightRecords: [WeightRecord], weightTrend: WeightTrend?, initialPull: InitialPull,
        rejectedLines: [RejectedLine], meals: [MealCard], usualDishes: UsualDishes?,
        notices: [Notice], usualWeighingTime: UsualWeighingTime?, goals: [Goal],
        dailyGuides: [DailyGuide], weeklyReviews: [WeeklyReview],
        expenditureEstimates: [ExpenditureEstimate], subscriptionStatus: SubscriptionStatus?,
        undelivered: UndeliveredRecords, conversation: Timeline.Conversation,
        mealFeedbacks: [MealFeedback], showsMealFeedback: Bool?,
        amountQuestions: [AmountQuestion],
        missingMealQuestions: [MissingMealQuestion],
        personalNoteReadings: [PersonalNoteReading], personalNotes: [PersonalNote],
        remembering: RememberingSetting,
        reminderGuides: [ReminderGuide],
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
        let completeFrom = initialPull.completeFrom(meals: meals)
        let meals = meals.filter { card in
            completeFrom.map { card.meal.day >= $0 || card.meal.cardDay >= $0 } ?? true
        }
        self.completeFrom = completeFrom
        self.meals = meals
        if case .completed = initialPull {
            hasAllRecords = true
        } else {
            hasAllRecords = false
        }
        amountQuestionsByMealId = AmountQuestionItem.itemsByMealId(
            amountQuestions, meals: meals, notes: personalNotes)
        usualDishCandidates =
            hasAllRecords ? UsualDishCandidate.candidates(of: usualDishes, among: meals) : []
        self.conversation = conversation
        missingMealAnswers = Dictionary(
            missingMealQuestions.compactMap { question in
                question.answer.map { (question.slot, $0) }
            },
            uniquingKeysWith: { _, last in last })
        self.goalRecords = goalRecords
        currentGoal = CurrentGoal(today: today, goals: goals, dailyGuides: dailyGuides)
        subscriptionStanding = subscriptionStatus.map {
            SubscriptionStanding(status: $0, now: now, timeZone: timeZone)
        }
        switch initialPull {
        case .inProgress:
            timeline = nil
        case .recentDays, .completed:
            let timeline = Timeline(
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
                        sentTexts: conversation.sentTexts, remembering: remembering),
                    reminderGuides: reminderGuides,
                    missingMealQuestions: missingMealQuestions,
                    hasAllRecords: hasAllRecords),
                firstDay: firstDay, today: today)
            self.timeline =
                completeFrom.map { timeline.showingDays(completeFrom: $0, today: today) }
                ?? timeline
        }
    }

    public enum InitialPull: Equatable, Sendable {
        case inProgress
        case recentDays(completeFrom: CalendarDay, startedDay: CalendarDay?)
        case completed(startedDay: CalendarDay?)

        init?(_ state: SyncState) {
            let startedDay = state.startedOn.flatMap(CalendarDay.init(yearMonthDay:))
            if state.hasCompletedInitialPull {
                self = .completed(startedDay: startedDay)
            } else if let completeFrom = state.completeFrom.flatMap(
                CalendarDay.init(yearMonthDay:))
            {
                self = .recentDays(completeFrom: completeFrom, startedDay: startedDay)
            } else {
                return nil
            }
        }

        fileprivate var startedDay: CalendarDay? {
            switch self {
            case .inProgress: nil
            case .recentDays(_, let startedDay), .completed(let startedDay): startedDay
            }
        }

        fileprivate func completeFrom(meals: [MealCard]) -> CalendarDay? {
            guard case .recentDays(let completeFrom, _) = self else { return nil }
            let daysWithPossiblyMissingDishes = meals.map(\.meal).filter {
                $0.day >= completeFrom
                    && CalendarDay(containing: $0.sentAt, in: $0.sentTimeZone) < completeFrom
            }.map(\.day)
            return daysWithPossiblyMissingDishes.max()?.advanced(by: 1) ?? completeFrom
        }
    }

    public var pastMonths: [PastMonth] {
        PastMonth.newestFirst(timeline?.days.prefix { $0.day < today } ?? [])
    }

    public var twoWeekSummary: TwoWeekSummary? {
        guard timeline != nil,
            completeFrom.map({
                $0 <= max(TwoWeekSummary.firstComparedDay(before: today), firstDay)
            }) ?? true
        else { return nil }
        return TwoWeekSummary(
            meals: meals, goals: goalRecords.goals, dailyGuides: goalRecords.dailyGuides,
            missingMealAnswers: missingMealAnswers, today: today)
    }

    public func todayIntake(adding dishes: [DishContents]) -> DayIntake? {
        timeline?.days.first { $0.day == today }.map {
            DayIntake(food: $0.food, dailyGuide: $0.dailyGuide, adding: dishes)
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

    public func mealRepeat(of card: MealCard) -> MealRepeat? {
        requiresSubscription ? nil : MealRepeat(of: card)
    }

    public var hasWrittenMeal: Bool? {
        timeline == nil || !hasAllRecords
            ? nil : meals.contains { !$0.meal.entry.isPhoto && $0.meal.sentTextId != nil }
    }

    public var asksFirstMeal: Bool {
        hasAllRecords && meals.isEmpty && !requiresSubscription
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
        guard isWeekComplete(monday.startOfWeek) else { return nil }
        let recap = WeekRecap(weekOf: monday, today: today, records: goalRecords, meals: meals)
        return recap?.offeringPrevious(if: isWeekComplete)
    }

    private func isWeekComplete(_ monday: CalendarDay) -> Bool {
        completeFrom.map { max(monday, firstDay) >= $0 } ?? true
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
