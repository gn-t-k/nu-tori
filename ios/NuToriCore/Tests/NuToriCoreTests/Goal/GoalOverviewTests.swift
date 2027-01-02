import Foundation
import NuToriCore
import Testing

@Suite("目標の画面")
struct GoalOverviewTests {
    static func day(_ month: Int, _ day: Int) -> CalendarDay {
        CalendarDay(year: 2026, month: month, day: day)
    }

    static func overview(
        today: CalendarDay, goals: [Goal], dailyGuides: [DailyGuide] = [],
        expenditureEstimates: [ExpenditureEstimate] = [], weeklyReviews: [WeeklyReview] = [],
        weightTrend: WeightTrend? = nil, weightRecords: [WeightRecord] = []
    ) -> GoalOverview? {
        GoalOverview(
            today: today,
            records: .fixture(
                goals: goals, dailyGuides: dailyGuides, expenditureEstimates: expenditureEstimates,
                weeklyReviews: weeklyReviews, weightTrend: weightTrend, weightRecords: weightRecords
            ))
    }

    static func trend(_ days: [(CalendarDay, Double)]) -> WeightTrend {
        WeightTrend(days: days.map { WeightTrend.Day(day: $0.0, kilograms: $0.1) })
    }

    static func losing(
        achievedOn achievedDay: CalendarDay? = nil, confirmedTrend: Double? = nil,
        closure: Goal.Closure? = nil, rests: [Goal.Rest] = []
    ) throws -> Goal {
        try Goal.losing(
            achievement: try achievedDay.map {
                try .inTokyo(on: $0, judgedAt: "\($0.yearMonthDay)T07:10:00+09:00")
            },
            deadlineConfirmation: try confirmedTrend.map {
                try .inTokyo(weightTrendKilograms: $0, confirmedAt: "2026-12-25T07:10:00+09:00")
            },
            closure: closure, rests: rests)
    }

    @Suite("目標がないとき")
    struct NoGoal {
        @Test("目標の画面を開かないこと")
        func hasNoOverview() {
            #expect(
                GoalOverviewTests.overview(today: GoalOverviewTests.day(11, 10), goals: []) == nil)
        }
    }
}
