import Foundation
import NuToriCore
import Testing

@Suite("記録の無い日が多い食事の質問の文")
struct MissingMealQuestionTests {
    static func question(
        _ slot: MealSlot, answer: MissingMealQuestion.Answer? = nil
    ) -> MissingMealQuestion {
        MissingMealQuestion(
            id: UUID(), slot: slot, askedDay: CalendarDay(year: 2026, month: 10, day: 19),
            missingDayCount: 8, answer: answer)
    }

    @Test("答える前は、食事の名前と、無い日の数を入れて聞くこと")
    func asks() {
        let question = Self.question(.lunch)

        #expect(question.title == "お昼は、食べないことが多いですか？")
        #expect(
            question.reasonText
                == "この2週間で、お昼の記録が無い日が8日ありました。答えに合わせて1日の目安を計算します。")
        #expect(question.answeredTitle == nil)
        #expect(question.answeredText == nil)
    }

    @Test("食べないことが多いと答えたあとは、その食事が無い日も全部記録できた日に数えると伝えること")
    func explainsSkipped() {
        let question = Self.question(.dinner, answer: .skipped)

        #expect(question.answeredTitle == "晩ごはん：食べないことが多い")
        #expect(question.answeredText == "晩ごはんが無い日も、全部記録できた日として1日の目安を計算します。")
    }

    @Test("書き忘れが多いと答えたあとは、その食事が無い日を食べた量が分からない日に数えると伝えること")
    func explainsForgotten() {
        let question = Self.question(.dinner, answer: .forgotten)

        #expect(question.answeredTitle == "晩ごはん：書き忘れが多い")
        #expect(question.answeredText == "晩ごはんが無い日は、食べた量が分からない日として1日の目安を計算します。")
    }

    @Test("届いた順によらず、朝・昼・夜の順に並べること")
    func ordersByMeal() {
        let questions = [Self.question(.dinner), Self.question(.breakfast), Self.question(.lunch)]

        #expect(
            MissingMealQuestion.inMealOrder(questions).map(\.slot)
                == [.breakfast, .lunch, .dinner])
    }
}
