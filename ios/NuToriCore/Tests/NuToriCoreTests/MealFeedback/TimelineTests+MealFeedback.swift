import Foundation
import NuToriCore
import Testing

extension TimelineTests {
    @Suite("食後のフィードバックの置き場")
    struct PlacingMealFeedback {
        static let day = CalendarDay(year: 2026, month: 9, day: 24)

        static func feedback(of card: MealCard, prompt: MealFeedbackItem.Prompt? = nil)
            -> MealFeedbackItem
        {
            MealFeedbackItem(mealId: card.meal.id, body: "ひとこと", prompt: prompt)
        }

        static func timeline(
            weightRecords: [WeightRecord] = [], meals: [MealCard],
            conversation: Timeline.Conversation = .none, mealFeedbacks: [MealFeedbackItem]
        ) -> Timeline {
            Timeline(
                input: Timeline.Input(
                    goalRecords: .fixture(weightRecords: weightRecords), rejectedLines: [],
                    meals: meals, notices: [], usualWeighingTime: nil, undelivered: .none,
                    conversation: conversation,
                    subscriptionNotices: [], mealFeedbacks: mealFeedbacks, mealReminderGuide: nil),
                firstDay: day, today: day)
        }

        @Suite("写真の食事のあとに、体重を量ったとき")
        struct PhotoMeal {
            let lunch: MealCard
            let evening: WeightRecord
            let timeline: Timeline

            init() throws {
                lunch = try .fixture(eatenAt: "2026-09-24T12:10:00+09:00", status: .estimated)
                evening = try .manual(72.8, at: "2026-09-24T21:00:00+09:00", in: "Asia/Tokyo")
                timeline = PlacingMealFeedback.timeline(
                    weightRecords: [evening], meals: [lunch],
                    mealFeedbacks: [
                        PlacingMealFeedback.feedback(of: lunch),
                        MealFeedbackItem(mealId: UUID(), body: "食事が無い", prompt: nil),
                    ])
            }

            @Test("食事のすぐ下に置き、食事が届いていないひとことは並べないこと")
            func belowMeal() {
                #expect(
                    timeline.days.map(\.items) == [
                        [
                            .meal(lunch), .mealFeedback(PlacingMealFeedback.feedback(of: lunch)),
                            .weightRecord(evening),
                        ]
                    ])
            }

            @Test("返事と同じく、AI の発言として前後を空けること")
            func spacedAsAi() throws {
                let day = try #require(timeline.days.first)

                #expect(day.items.map(\.speaker) == [.me, .ai, .me])
                #expect(
                    day.items.map { day.spacing(before: $0) } == [.dayStart, .apart, .apart])
            }
        }

        @Suite("送った文章に2つの食事がつながっているとき")
        struct WrittenMeals {
            let sentText: SentText
            let breakfast: MealCard
            let lunch: MealCard
            let timeline: Timeline

            init() throws {
                sentText = try .fixture("朝はパン、昼はうどん", sentAt: "2026-09-24T12:11:00+09:00")
                breakfast = try PlacingConversation.writtenMeal(
                    from: sentText, eatenAt: "2026-09-24T08:00:00+09:00",
                    sentAt: "2026-09-24T12:11:00+09:00")
                lunch = try PlacingConversation.writtenMeal(
                    from: sentText, eatenAt: "2026-09-24T12:00:00+09:00",
                    sentAt: "2026-09-24T12:11:00+09:00")
                timeline = PlacingMealFeedback.timeline(
                    meals: [lunch, breakfast],
                    conversation: Timeline.Conversation(
                        sentTexts: [sentText],
                        statuses: [
                            sentText.id: SentTextStatus(classification: .meal, reply: .notRequested)
                        ], replies: [], streams: [:]),
                    mealFeedbacks: [lunch, breakfast].map { PlacingMealFeedback.feedback(of: $0) })
            }

            @Test("吹き出しのすぐ下に、食事の順に並べること")
            func belowBubble() {
                #expect(
                    timeline.days.map(\.items) == [
                        [
                            .sentText(
                                SentTextBubble(
                                    sentText: sentText, meals: [breakfast, lunch], replyLine: nil,
                                    rejectedLine: nil)),
                            .mealFeedback(PlacingMealFeedback.feedback(of: breakfast)),
                            .mealFeedback(PlacingMealFeedback.feedback(of: lunch)),
                        ]
                    ])
            }
        }
    }

    @Suite("食後のフィードバックを出すかの問い")
    struct AskingMealFeedbackSetting {
        let card: MealCard

        init() throws {
            card = try .fixture(eatenAt: "2026-11-02T12:10:00+09:00", status: .estimated)
        }

        private func prompts(asksSetting: Bool, showsMealFeedback: Bool?) throws
            -> [MealFeedbackItem.Prompt?]
        {
            let snapshot = try TimelineSnapshot.fixture(
                meals: [card],
                mealFeedbacks: [
                    MealFeedback(mealId: card.meal.id, body: "ひとこと", asksSetting: asksSetting)
                ], showsMealFeedback: showsMealFeedback)
            return try #require(snapshot.timeline).days.flatMap(\.items).compactMap { item in
                if case .mealFeedback(let feedback) = item { .some(feedback.prompt) } else { nil }
            }
        }

        @Test("設定を聞くひとことは、まだ答えていなければ問いを出すこと")
        func asksWhenUnanswered() throws {
            #expect(try prompts(asksSetting: true, showsMealFeedback: nil) == [.question])
        }

        @Test("設定を聞くひとことは、答えたあとは今の設定を出すこと")
        func showsCurrentSetting() throws {
            #expect(
                try prompts(asksSetting: true, showsMealFeedback: true)
                    == [.answered(shows: true)])
            #expect(
                try prompts(asksSetting: true, showsMealFeedback: false)
                    == [.answered(shows: false)])
        }

        @Test("設定を聞かないひとことは、答えていてもいなくても文だけにすること")
        func plainWithoutAsking() throws {
            #expect(try prompts(asksSetting: false, showsMealFeedback: nil) == [nil])
            #expect(try prompts(asksSetting: false, showsMealFeedback: false) == [nil])
        }

        @Test("最初の取り込みが終わるまでは、問いを出さないこと")
        func waitsForInitialPull() throws {
            let snapshot = try TimelineSnapshot.fixture(
                meals: [card],
                mealFeedbacks: [
                    MealFeedback(mealId: card.meal.id, body: "ひとこと", asksSetting: true)
                ], initialPull: .inProgress)

            #expect(snapshot.timeline == nil)
        }
    }
}
