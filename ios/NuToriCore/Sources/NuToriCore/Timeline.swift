import Foundation
public import NuToriAPI

public struct Timeline: Sendable {
    public private(set) var dayRange: ClosedRange<CalendarDay>
    public private(set) var awaitsEarlierDays = false

    public init(input: Input, firstDay: CalendarDay, today: CalendarDay) {
        let weightRecordsByDay = Dictionary(
            grouping: input.weightRecords.filter { $0.day >= firstDay }, by: \.day)
        let mealsByEatenDay = Dictionary(
            grouping: input.meals.filter { $0.meal.day >= firstDay }, by: \.meal.day)
        // 答えることになる知らせは、答える書き込みがまだ届いていなくても並べない。待つと入れ替わりが2回に見える（#325）
        let recordedDays = Set(input.weightRecords.map(\.day))
        let noticesByDay = Dictionary(
            grouping: input.notices.compactMap { notice -> (day: CalendarDay, notice: Notice)? in
                guard notice.response == nil, let targetDay = notice.targetDay,
                    targetDay >= firstDay,
                    !MissedWeightRecordPlan.isToRespond(notice, recordedDays: recordedDays)
                else { return nil }
                return (targetDay, notice)
            },
            by: \.day)
        let goalSetupNotice = input.notices.first { $0.kind == .goalSetup }
        let goalSetupNoticeDay = goalSetupNotice.map {
            max(CalendarDay(containing: $0.issuedAt, in: $0.timeZone), firstDay)
        }
        let rejectedWeightLines = input.rejectedLines.compactMap(\.weightLine)
        let cardsByMealId = Dictionary(
            input.meals.map { ($0.meal.id, $0) }, uniquingKeysWith: { first, _ in first })
        let rejectedMealLines = input.rejectedLines.compactMap(\.mealLine).filter {
            $0.placement(in: cardsByMealId[$0.meal.id]) == .timeline
        }
        undelivered = input.undelivered
        notices = input.notices
        self.goalSetupNotice = goalSetupNotice
        let conversation = ConversationItems(
            input.conversation, rejectedLines: input.rejectedLines.compactMap(\.sentTextLine),
            cardsByMealId: cardsByMealId, undelivered: input.undelivered)
        let mealsByDay = Dictionary(
            grouping: input.meals.filter {
                $0.meal.cardDay >= firstDay && !conversation.joinedMealIds.contains($0.meal.id)
            }, by: \.meal.cardDay)
        let bubblesByDay = Dictionary(
            grouping: conversation.bubbles.filter { $0.sentText.day >= firstDay },
            by: \.sentText.day)
        let feedbacksByMealId = Dictionary(
            input.mealFeedbacks.map { ($0.mealId, $0) }, uniquingKeysWith: { _, last in last })
        let readingsBySentTextId = Dictionary(
            input.personalNoteReadings.map { ($0.sentTextId, $0) },
            uniquingKeysWith: { _, last in last })
        let ring = { (day: CalendarDay) in
            DayRing(
                hasWeightRecord: weightRecordsByDay[day] != nil,
                food: DayFood(meals: mealsByEatenDay[day] ?? []),
                dailyGuide: DailyGuideForDay(
                    on: day, goals: input.goals, dailyGuides: input.dailyGuides)?.amounts)
        }
        let weeklyReviewsByDay = Dictionary(
            grouping: Self.weeklyReviewItems(
                input: input, firstDay: firstDay, mealDays: Array(mealsByEatenDay.keys),
                ring: ring),
            by: \.day)
        let goalNoticesByDay = Dictionary(
            grouping: GoalNotice.notices(
                goals: input.goals,
                currentGoalId: CurrentGoal(
                    today: today, goals: input.goals, dailyGuides: input.dailyGuides)?.goal.id),
            by: { max(CalendarDay(containing: $0.issuedAt, in: $0.timeZone), firstDay) })
        let subscriptionNoticesByDay = Dictionary(
            grouping: input.subscriptionNotices.filter { $0.day >= firstDay }, by: \.day)
        let lastDay =
            ([today] + weightRecordsByDay.keys + mealsByDay.keys + noticesByDay.keys
            + bubblesByDay.keys + [goalSetupNoticeDay].compactMap(\.self)
            + weeklyReviewsByDay.keys + goalNoticesByDay.keys).max()!
        let range = firstDay...max(firstDay, lastDay)
        dayRange = range
        days = range.map { day in
            Day(
                day: day,
                isToday: day == today,
                items: (subscriptionNoticesByDay[day] ?? []).map { .subscriptionNotice($0) }
                    + Self.items(
                        records: weightRecordsByDay[day] ?? [],
                        rejectedLines: rejectedWeightLines.filter { $0.record.day == day },
                        meals: mealsByDay[day] ?? [],
                        rejectedMealLines: rejectedMealLines.filter { $0.meal.cardDay == day },
                        notices: (noticesByDay[day] ?? []).compactMap {
                            NoticeCard(
                                unanswered: $0.notice, today: today,
                                usualWeighingTime: input.usualWeighingTime)
                        },
                        goalSetupNotice: goalSetupNoticeDay == day ? goalSetupNotice : nil,
                        weeklyReviews: weeklyReviewsByDay[day] ?? [],
                        goalNotices: goalNoticesByDay[day] ?? [],
                        reminderGuides: input.reminderGuides.filter { $0.day == day },
                        bubbles: bubblesByDay[day] ?? [],
                        rejectedSentTextLines: conversation.separateLines.filter {
                            $0.sentText.day == day
                        },
                        replies: conversation.replies,
                        mealFeedbacks: feedbacksByMealId,
                        personalNoteReadings: readingsBySentTextId
                    ),
                food: DayFood(meals: mealsByEatenDay[day] ?? []),
                dailyGuide: DailyGuideForDay(
                    on: day, goals: input.goals, dailyGuides: input.dailyGuides)?.amounts
            )
        }
    }

    public private(set) var days: [Day]

    func showingDays(completeFrom: CalendarDay, today: CalendarDay) -> Timeline? {
        guard completeFrom > dayRange.lowerBound else { return self }
        let incompleteReviewDays = days.filter { day in
            day.day >= completeFrom
                && day.items.contains { item in
                    if case .weeklyReviewCard(let card) = item {
                        card.rings.contains {
                            $0.day >= dayRange.lowerBound && $0.day < completeFrom
                        }
                    } else {
                        false
                    }
                }
        }.map(\.day)
        let firstShownDay = incompleteReviewDays.max()?.advanced(by: 1) ?? completeFrom
        guard firstShownDay <= today else { return nil }
        var shown = self
        shown.days = days.filter { $0.day >= firstShownDay }
        shown.dayRange = firstShownDay...dayRange.upperBound
        shown.awaitsEarlierDays = true
        return shown
    }

    public var newestDay: CalendarDay? {
        days.last?.day
    }

    public func isUndelivered(_ item: Item) -> Bool {
        undelivered.contains(item)
    }

    private let undelivered: UndeliveredRecords
    private let notices: [Notice]

    public let goalSetupNotice: Notice?

    public var unansweredNoticeLines: [UnansweredNoticeLine] {
        UnansweredNoticeLine.lines(
            weightNoticeAwaitingAnswer: noticeAwaitingAnswer, notices: notices)
    }

    public var noticeAwaitingAnswer: NoticeCard? {
        days.reversed().lazy.flatMap(\.items)
            .compactMap { item -> NoticeCard? in
                if case .notice(let card) = item, card.form == .awaitingAnswer { card } else { nil }
            }
            .first
    }

    public static func firstDay(
        startedDay: CalendarDay?, weightRecords: [WeightRecord], today: CalendarDay
    ) -> CalendarDay {
        startedDay ?? weightRecords.map(\.day).min() ?? today
    }

    public func landing(for reminder: ReminderLanding) -> Landing {
        switch reminder {
        case .notice(let noticeId):
            let item = days.lazy.flatMap(\.items).first { item in
                if case .notice(let card) = item { card.notice.id == noticeId } else { false }
            }
            guard let item else { return .end }
            return .item(item.id)
        case .timelineEnd:
            return .end
        }
    }

    public enum ItemSpacing: Equatable, Sendable {
        case close
        case apart
        case dayStart
    }

    public enum Speaker: Equatable, Sendable {
        case me
        case ai
        case app
    }

    public enum Landing: Equatable, Sendable {
        case item(Item.ID)
        case end
    }

    public struct Input: Sendable {
        public let goalRecords: GoalRecords
        public let rejectedLines: [RejectedLine]
        public let meals: [MealCard]
        public let notices: [Notice]
        public let usualWeighingTime: UsualWeighingTime?
        public let undelivered: UndeliveredRecords
        public let conversation: Conversation
        public let subscriptionNotices: [SubscriptionNotice]
        public let mealFeedbacks: [MealFeedbackItem]
        public let personalNoteReadings: [PersonalNoteReadingItem]
        public let reminderGuides: [ReminderGuide]
        public let missingMealQuestions: [MissingMealQuestion]
        public let hasAllRecords: Bool

        public init(
            goalRecords: GoalRecords,
            rejectedLines: [RejectedLine],
            meals: [MealCard],
            notices: [Notice],
            usualWeighingTime: UsualWeighingTime?,
            undelivered: UndeliveredRecords,
            conversation: Conversation,
            subscriptionNotices: [SubscriptionNotice],
            mealFeedbacks: [MealFeedbackItem],
            personalNoteReadings: [PersonalNoteReadingItem],
            reminderGuides: [ReminderGuide],
            missingMealQuestions: [MissingMealQuestion],
            hasAllRecords: Bool
        ) {
            self.hasAllRecords = hasAllRecords
            self.missingMealQuestions = missingMealQuestions
            self.reminderGuides = reminderGuides
            self.personalNoteReadings = personalNoteReadings
            self.mealFeedbacks = mealFeedbacks
            self.subscriptionNotices = subscriptionNotices
            self.goalRecords = goalRecords
            self.rejectedLines = rejectedLines
            self.meals = meals
            self.notices = notices
            self.usualWeighingTime = usualWeighingTime
            self.undelivered = undelivered
            self.conversation = conversation
        }

        public var weightRecords: [WeightRecord] { goalRecords.weightRecords }
        var goals: [Goal] { goalRecords.goals }
        var dailyGuides: [DailyGuide] { goalRecords.dailyGuides }
    }

    public struct Day: Hashable, Sendable {
        public let day: CalendarDay
        public let items: [Item]
        public let food: DayFood
        public let dailyGuide: DailyGuidePlan?

        public init(
            day: CalendarDay, isToday: Bool, items: [Item], food: DayFood,
            dailyGuide: DailyGuidePlan?
        ) {
            self.day = day
            self.isToday = isToday
            self.items = items
            self.food = food
            self.dailyGuide = dailyGuide
        }

        // 描かない日も `days` からは外さない（#870）
        public var showsHeading: Bool {
            isToday || !items.isEmpty
        }

        public var representativeWeight: RepresentativeWeight? {
            RepresentativeWeight(
                sameDayRecords: items.compactMap {
                    if case .weightRecord(let record) = $0 { record } else { nil }
                })
        }

        // 日の最初の項目は話し手で決めず日の始まりとして返し（#844）、会話の区切りを持たず隣り合う2つだけで決める（#449 の解決コメント）
        public func spacing(before item: Item) -> ItemSpacing {
            guard let index = items.firstIndex(of: item), index > 0 else { return .dayStart }
            return items[index - 1].speaker == item.speaker ? .close : .apart
        }

        public var ring: DayRing {
            DayRing(
                hasWeightRecord: items.contains {
                    if case .weightRecord = $0 { true } else { false }
                },
                food: food, dailyGuide: dailyGuide)
        }

        public var againstGuide: DayAgainstGuide? {
            dailyGuide.map { DayAgainstGuide(eaten: food.eatenTotals, guide: $0) }
        }

        public var intake: DayIntake {
            DayIntake(food: food, dailyGuide: dailyGuide)
        }

        private let isToday: Bool
    }

    public enum Item: Hashable, Sendable, Identifiable {
        case weightRecord(WeightRecord)
        case rejectedWeightLine(RejectedWeightLine)
        case meal(MealCard)
        case rejectedMealLine(RejectedMealLine)
        case notice(NoticeCard)
        case goalSetupNotice(Notice)
        case weeklyReviewCard(WeeklyReviewCard)
        case dailyGuideChangeNotice(DailyGuideChangeNotice)
        case missingMealQuestion(MissingMealQuestion)
        case goalNotice(GoalNotice)
        case sentText(SentTextBubble)
        case rejectedSentTextLine(RejectedSentTextLine)
        case reply(TimelineReply)
        case personalNoteReading(PersonalNoteReadingItem)
        case mealFeedback(MealFeedbackItem)
        case subscriptionNotice(SubscriptionNotice)
        case reminderGuide(ReminderGuide)
        case appStoreRatingGuide

        public var speaker: Speaker {
            switch self {
            case .weightRecord, .rejectedWeightLine, .meal, .rejectedMealLine, .sentText,
                .rejectedSentTextLine:
                .me
            case .reply, .personalNoteReading, .mealFeedback: .ai
            case .notice, .goalSetupNotice, .weeklyReviewCard, .dailyGuideChangeNotice, .goalNotice,
                .subscriptionNotice, .reminderGuide, .missingMealQuestion, .appStoreRatingGuide:
                .app
            }
        }

        public enum OwnRecord: Sendable {
            case weight(WeightRecord)
            case meal(MealCard)
            case sentText(SentTextBubble)
        }

        var ownRecord: OwnRecord? {
            switch self {
            case .weightRecord(let record): .weight(record)
            case .meal(let card): .meal(card)
            case .sentText(let bubble): .sentText(bubble)
            case .rejectedWeightLine, .rejectedMealLine, .rejectedSentTextLine, .notice,
                .goalSetupNotice, .weeklyReviewCard, .dailyGuideChangeNotice, .goalNotice, .reply,
                .personalNoteReading, .mealFeedback, .subscriptionNotice, .reminderGuide,
                .missingMealQuestion, .appStoreRatingGuide:
                nil
            }
        }

        fileprivate var mealIds: [UUID] {
            switch ownRecord {
            case .meal(let card): [card.meal.id]
            case .sentText(let bubble): bubble.meals.map(\.meal.id)
            case .weight, nil: []
            }
        }

        var noticeId: UUID? {
            switch self {
            case .notice(let card): card.notice.id
            case .goalSetupNotice(let notice): notice.id
            case .weightRecord, .rejectedWeightLine, .meal, .rejectedMealLine, .sentText,
                .rejectedSentTextLine, .reply, .personalNoteReading, .mealFeedback,
                .weeklyReviewCard,
                .dailyGuideChangeNotice, .goalNotice, .subscriptionNotice, .reminderGuide,
                .missingMealQuestion, .appStoreRatingGuide:
                nil
            }
        }

        public var id: String {
            switch self {
            case .weightRecord(let record): "record-\(record.id.uuidString)"
            case .rejectedWeightLine(let line): "rejection-\(line.record.id.uuidString)"
            case .meal(let card): "meal-\(card.meal.id.uuidString)"
            case .rejectedMealLine(let line): "meal-rejection-\(line.recordId.uuidString)"
            case .notice(let card): "notice-\(card.notice.id.uuidString)"
            case .goalSetupNotice(let notice): "notice-\(notice.id.uuidString)"
            case .sentText(let bubble): "sent-text-\(bubble.sentText.id.uuidString)"
            case .rejectedSentTextLine(let line):
                "sent-text-rejection-\(line.sentText.id.uuidString)"
            case .reply(let reply): "reply-\(reply.id.uuidString)"
            case .personalNoteReading(let reading):
                "personal-note-reading-\(reading.sentTextId.uuidString)"
            case .mealFeedback(let feedback): "meal-feedback-\(feedback.mealId.uuidString)"
            case .weeklyReviewCard(let card): "weekly-review-\(card.review.id.uuidString)"
            case .dailyGuideChangeNotice(let notice):
                "daily-guide-change-\(notice.review.id.uuidString)"
            case .missingMealQuestion(let question):
                "missing-meal-question-\(question.id.uuidString)"
            case .goalNotice(let notice):
                "goal-\(notice.kind.idPrefix)-\(notice.goal.id.uuidString)"
            case .subscriptionNotice(let notice): "subscription-\(notice.kind.idSuffix)"
            case .reminderGuide(let guide): "reminder-guide-\(guide.topic.rawValue)"
            case .appStoreRatingGuide: "app-store-rating-guide"
            }
        }
    }

    private static func items(
        records: [WeightRecord],
        rejectedLines: [RejectedWeightLine],
        meals: [MealCard],
        rejectedMealLines: [RejectedMealLine],
        notices: [NoticeCard],
        goalSetupNotice: Notice?,
        weeklyReviews: [WeeklyReviewItems],
        goalNotices: [GoalNotice],
        reminderGuides: [ReminderGuide],
        bubbles: [SentTextBubble],
        rejectedSentTextLines: [RejectedSentTextLine],
        replies: [UUID: [TimelineReply]],
        mealFeedbacks: [UUID: MealFeedbackItem],
        personalNoteReadings: [UUID: PersonalNoteReadingItem]
    ) -> [Item] {
        var placed =
            (records.map { Placed(record: $0) } + meals.map { Placed(card: $0) }
            + rejectedMealLines.map { Placed(line: $0) } + notices.map { Placed(notice: $0) }
            + [goalSetupNotice].compactMap(\.self).map { Placed(goalSetupNotice: $0) }
            + weeklyReviews.map { Placed(weeklyReviewCard: $0.card) }
            + goalNotices.map { Placed(goalNotice: $0) }
            + reminderGuides.map { Placed(reminderGuide: $0) }
            + bubbles.map { Placed(bubble: $0) } + rejectedSentTextLines.map { Placed(line: $0) })
            .sorted()
        for line in rejectedLines.sorted(by: { $0.record.instant < $1.record.instant }) {
            let lineItem = Placed(
                instant: line.record.instant, eatenAt: nil, item: .rejectedWeightLine(line))
            switch line.placement {
            case .belowRecord:
                if let index = placed.firstIndex(where: { placedItem in
                    guard case .weightRecord(let record) = placedItem.item else { return false }
                    return record.id == line.record.id
                }) {
                    placed.insert(lineItem, at: index + 1)
                } else {
                    placed.append(lineItem)
                }
            case .insteadOfRecord:
                let index =
                    placed.firstIndex { $0.instant > line.record.instant } ?? placed.endIndex
                placed.insert(lineItem, at: index)
            }
        }
        var items = placed.map(\.item)
        for review in weeklyReviews {
            guard let cardIndex = items.firstIndex(of: .weeklyReviewCard(review.card)) else {
                continue
            }
            items.insert(
                contentsOf: [
                    review.changeNotice.map { .dailyGuideChangeNotice($0) },
                    review.missingMealQuestion.map { .missingMealQuestion($0) },
                    review.asksForRating ? .appStoreRatingGuide : nil,
                ].compactMap(\.self), at: cardIndex + 1)
        }
        for bubble in bubbles {
            guard let sentReplies = replies[bubble.sentText.id],
                let bubbleIndex = items.firstIndex(of: .sentText(bubble))
            else { continue }
            let reading = personalNoteReadings[bubble.sentText.id].map {
                Item.personalNoteReading($0)
            }
            items.insert(
                contentsOf: sentReplies.map { .reply($0) } + [reading].compactMap(\.self),
                at: bubbleIndex + 1)
        }
        return items.flatMap { item in
            [item] + item.mealIds.compactMap { mealFeedbacks[$0] }.map { .mealFeedback($0) }
        }
    }

    private struct Placed: Comparable {
        let instant: Date
        let eatenAt: Date?
        let item: Item

        init(instant: Date, eatenAt: Date?, item: Item) {
            self.instant = instant
            self.eatenAt = eatenAt
            self.item = item
        }

        init(record: WeightRecord) {
            self.init(instant: record.instant, eatenAt: nil, item: .weightRecord(record))
        }

        init(card: MealCard) {
            self.init(
                instant: card.meal.sentAt, eatenAt: card.meal.eatenAt, item: .meal(card))
        }

        init(line: RejectedMealLine) {
            self.init(
                instant: line.meal.sentAt, eatenAt: line.meal.eatenAt,
                item: .rejectedMealLine(line))
        }

        init(bubble: SentTextBubble) {
            self.init(instant: bubble.sentText.sentAt, eatenAt: nil, item: .sentText(bubble))
        }

        init(line: RejectedSentTextLine) {
            self.init(
                instant: line.sentText.sentAt, eatenAt: nil, item: .rejectedSentTextLine(line))
        }

        init(notice: NoticeCard) {
            self.init(instant: notice.notice.issuedAt, eatenAt: nil, item: .notice(notice))
        }

        init(goalSetupNotice notice: Notice) {
            self.init(instant: notice.issuedAt, eatenAt: nil, item: .goalSetupNotice(notice))
        }

        init(weeklyReviewCard card: WeeklyReviewCard) {
            self.init(
                instant: card.review.reviewedAt, eatenAt: nil, item: .weeklyReviewCard(card))
        }

        init(goalNotice notice: GoalNotice) {
            self.init(instant: notice.issuedAt, eatenAt: nil, item: .goalNotice(notice))
        }

        init(reminderGuide guide: ReminderGuide) {
            self.init(
                instant: guide.notifiedAt, eatenAt: nil, item: .reminderGuide(guide))
        }

        static func < (lhs: Placed, rhs: Placed) -> Bool {
            (lhs.instant, lhs.eatenAt ?? .distantPast, lhs.item.id)
                < (rhs.instant, rhs.eatenAt ?? .distantPast, rhs.item.id)
        }
    }
}
