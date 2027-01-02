import Foundation
import NuToriCore
import Testing

extension TimelineTests {
    @Suite("1日の目安と比べる日")
    struct DailyGuideOfDay {
        let timeline: Timeline
        let guide: DailyGuide

        init() throws {
            let startedGoal = try Goal.losing(startedOn: CalendarDay(year: 2026, month: 10, day: 6))
            guide = DailyGuide(
                id: UUID(), goalId: startedGoal.id, expenditureEstimateId: UUID(),
                effectiveDay: CalendarDay(year: 2026, month: 10, day: 6), energyKilocalories: 1850,
                proteinGrams: 130, fatGrams: 50, carbohydrateGrams: 220, limitHits: [])
            timeline = Timeline.fixture(
                goalRecords: .fixture(goals: [startedGoal], dailyGuides: [guide]),
                firstDay: CalendarDay(year: 2026, month: 10, day: 5),
                today: CalendarDay(year: 2026, month: 10, day: 7))
        }

        @Test("目標を立てた日から1日の目安と比べ、立てる前の日は比べないこと")
        func comparesFromStartedDay() {
            #expect(timeline.days.map(\.ring.dailyGuide) == [nil, guide.amounts, guide.amounts])
        }
    }

    @Suite("休みのある日")
    struct RestedDay {
        @Test("休みの日だけを休みの量と比べ、戻る日から休む前の1日の目安と比べること")
        func comparesWithRestAmounts() throws {
            let rest = Goal.Rest.fixture(
                from: CalendarDay(year: 2026, month: 10, day: 7),
                until: CalendarDay(year: 2026, month: 10, day: 8))
            let goal = try Goal.losing(
                startedOn: CalendarDay(year: 2026, month: 10, day: 6), rests: [rest])
            let guide = DailyGuide(
                id: UUID(), goalId: goal.id, expenditureEstimateId: UUID(),
                effectiveDay: CalendarDay(year: 2026, month: 10, day: 6), energyKilocalories: 1850,
                proteinGrams: 130, fatGrams: 50, carbohydrateGrams: 220, limitHits: [])
            let timeline = Timeline.fixture(
                goalRecords: .fixture(goals: [goal], dailyGuides: [guide]),
                firstDay: CalendarDay(year: 2026, month: 10, day: 6),
                today: CalendarDay(year: 2026, month: 10, day: 8))

            #expect(
                timeline.days.map(\.ring.dailyGuide)
                    == [guide.amounts, rest.dailyGuide, guide.amounts])
        }
    }

    @Suite("目標が無いとき")
    struct NoGoal {
        @Test("どの日も1日の目安と比べないこと")
        func comparesNoDay() {
            let timeline = Timeline.fixture(
                firstDay: CalendarDay(year: 2026, month: 10, day: 5),
                today: CalendarDay(year: 2026, month: 10, day: 6))

            #expect(timeline.days.map(\.ring.dailyGuide) == [nil, nil])
        }
    }
}
