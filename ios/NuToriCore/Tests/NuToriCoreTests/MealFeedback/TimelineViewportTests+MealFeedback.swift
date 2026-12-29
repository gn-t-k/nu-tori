import Foundation
import NuToriCore
import Testing

extension TimelineViewportTests {
    @Suite("いちばん下の食事に、食後のフィードバックが届いたとき")
    struct MealFeedbackArrived {
        let withoutFeedback: [Timeline.Day]
        let withFeedback: [Timeline.Day]
        let arrivedAt: Date

        init() throws {
            let card = try MealCard.fixture(
                eatenAt: "2026-10-13T12:10:00+09:00", status: .estimated)
            func days(_ feedbacks: [MealFeedbackItem]) -> [Timeline.Day] {
                Timeline(
                    input: Timeline.Input(
                        goalRecords: .fixture(), rejectedLines: [], meals: [card], notices: [],
                        usualWeighingTime: nil,
                        undelivered: .none, conversation: .none, subscriptionNotices: [],
                        mealFeedbacks: feedbacks, mealReminderGuide: nil),
                    firstDay: TimelineViewportTests.today, today: TimelineViewportTests.today
                ).days
            }
            withoutFeedback = days([])
            withFeedback = days([
                MealFeedbackItem(mealId: card.meal.id, body: "ひとこと", prompt: .question)
            ])
            arrivedAt = card.meal.sentAt.addingTimeInterval(20)
        }

        @Test("一番下を見ていれば、一番下を追うこと")
        func followsAtEnd() {
            var viewport = TimelineViewportTests.opened()

            let instructions = viewport.daysChanged(
                from: withoutFeedback, to: withFeedback, now: arrivedAt)

            #expect(instructions.isEmpty)
            #expect(viewport.followsSizeChanges)
            #expect(viewport.contentHeightChanged() == [.scroll(to: .end, animated: false)])
        }

        @Test("遡っていれば、読んでいる所から動かさないこと")
        func staysWhenScrolledAway() {
            var viewport = TimelineViewportTests.scrolledAway()

            let instructions = viewport.daysChanged(
                from: withoutFeedback, to: withFeedback, now: arrivedAt)

            #expect(instructions.isEmpty)
            #expect(viewport.waitingInstructions.isEmpty)
            #expect(viewport.contentHeightChanged().isEmpty)
        }
    }
}
