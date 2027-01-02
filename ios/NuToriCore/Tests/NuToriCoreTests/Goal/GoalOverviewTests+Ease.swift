import Foundation
import NuToriAPI
import NuToriCore
import Testing

extension GoalOverviewTests {
    @Suite("きついときの入口と休み")
    struct Ease {
        static func losing(restingFrom startedDay: CalendarDay, until resumesDay: CalendarDay)
            throws
            -> Goal
        {
            try Goal.losing(rests: [.fixture(from: startedDay, until: resumesDay)])
        }

        @Suite("入口を出すか")
        struct Offered {
            static func ease(today: CalendarDay, goals: [Goal]) throws -> GoalOverview.Ease? {
                try #require(GoalOverviewTests.overview(today: today, goals: goals)).ease
            }

            @Test("進行中の減量では、期限の前の日まで出し、期限の日には出さないこと")
            func offersUntilDeadline() throws {
                let goal = try Goal.losing()

                #expect(
                    try Self.ease(today: GoalOverviewTests.day(12, 23), goals: [goal]) == .offered)
                #expect(try Self.ease(today: GoalOverviewTests.day(12, 24), goals: [goal]) == nil)
            }

            @Test("維持の目標では出さないこと")
            func hidesForMaintenance() throws {
                #expect(
                    try Self.ease(
                        today: GoalOverviewTests.day(11, 3), goals: [try .maintaining()]) == nil)
            }

            @Test("期限より前に達成したら、出さないこと")
            func hidesAfterAchievement() throws {
                let goal = try GoalOverviewTests.losing(achievedOn: GoalOverviewTests.day(11, 8))

                #expect(try Self.ease(today: GoalOverviewTests.day(11, 10), goals: [goal]) == nil)
            }

            @Test("休みを始めた日より前の日になっても、終わっていない休みがあれば出さないこと")
            func hidesBeforeStartedDayOfRest() throws {
                let goal = try Ease.losing(
                    restingFrom: GoalOverviewTests.day(11, 11),
                    until: GoalOverviewTests.day(11, 18))

                #expect(try Self.ease(today: GoalOverviewTests.day(11, 10), goals: [goal]) == nil)
            }

            @Test("始めた日に終えた休みは無いものとし、入口を出すこと")
            func offersAfterRestEndedOnStartedDay() throws {
                let goal = try Ease.losing(
                    restingFrom: GoalOverviewTests.day(11, 10),
                    until: GoalOverviewTests.day(11, 10))

                #expect(
                    try Self.ease(today: GoalOverviewTests.day(11, 10), goals: [goal]) == .offered)
            }
        }

        @Suite("休み中のとき")
        struct Resting {
            let goal: Goal
            let overview: GoalOverview

            init() throws {
                goal = try Ease.losing(
                    restingFrom: GoalOverviewTests.day(10, 20),
                    until: GoalOverviewTests.day(10, 27))
                let (estimates, guides) = EnergyChart.records(
                    goal,
                    [
                        (GoalOverviewTests.day(10, 1), 2190, 1880),
                        (GoalOverviewTests.day(10, 12), 2160, 1860),
                        (GoalOverviewTests.day(10, 19), 2140, 1850),
                    ])
                overview = try #require(
                    GoalOverviewTests.overview(
                        today: GoalOverviewTests.day(10, 22), goals: [goal], dailyGuides: guides,
                        expenditureEstimates: estimates))
            }

            @Test("今の目標のカードに、休みの残り日数と戻る日と期限を出すこと")
            func showsRestOnCard() {
                #expect(overview.card.summary == "減量を休み中")
                #expect(overview.card.title == "休みはあと 5 日")
                #expect(overview.card.detail == "10月27日から減量に戻ります。12月24日までに 68.0 kg")
                #expect(overview.card.action == .switchGoal)
            }

            @Test("終える確かめに、休む前の1日の目安と、残りの日数だけ早まる期限を出すこと")
            func confirmsEnding() throws {
                guard case .resting(let resting) = overview.ease else {
                    Issue.record("休み中になっていない")
                    return
                }
                #expect(resting.restId == goal.rests.first?.id)
                #expect(
                    resting.endConfirmation == "今日から1日の目安は 1,850 kcal に、期限は 12月19日 になります。")
            }

            @Test("休みの途中で達成しても、終えられること。期限には触れないこと")
            func endsAfterAchievement() throws {
                let day = GoalOverviewTests.day(10, 21)
                let achieved = try GoalOverviewTests.losing(achievedOn: day, rests: goal.rests)
                let overview = try #require(
                    GoalOverviewTests.overview(
                        today: GoalOverviewTests.day(10, 22), goals: [achieved],
                        dailyGuides: EnergyChart.records(
                            achieved, [(GoalOverviewTests.day(10, 19), 2140, 1850)]
                        ).1))
                guard case .resting(let resting) = overview.ease else {
                    Issue.record("終えられない")
                    return
                }
                #expect(resting.endConfirmation == "今日から1日の目安は 1,850 kcal になります。")
            }

            @Test("1日の目安は、休みの量と休みの始まりと、体重を保つ量であることを出すこと")
            func showsRestAmounts() {
                #expect(overview.currentDailyGuide?.energyKilocalories == 2200)
                #expect(overview.currentDailyGuideSince == "10月20日から")
                #expect(overview.currentDailyGuideNote == "休み中は、体重を保つ量です")
            }

            @Test("体重の傾向では、間に合うかを見ないと書くこと")
            func skipsPace() {
                #expect(overview.weightChart.progress?.pace == "休み中は、間に合うかどうかを見ません")
            }

            @Test("1日の目安の棒とグラフに、休みの量を入れること")
            func drawsRestAmounts() {
                #expect(overview.energyChart?.bars.dailyGuideKilocalories == 2200)
                #expect(
                    overview.energyChart?.graph?.points.map(\.dailyGuideKilocalories)
                        == [1880, 1860, 1850, 2200])
            }
        }

        @Suite("休みの終わり")
        struct Ending {
            let goal: Goal

            init() throws {
                goal = try Ease.losing(
                    restingFrom: GoalOverviewTests.day(10, 20),
                    until: GoalOverviewTests.day(10, 27))
            }

            @Test("最後の日は「あと 1 日」とすること")
            func showsLastDay() throws {
                let overview = try #require(
                    GoalOverviewTests.overview(
                        today: GoalOverviewTests.day(10, 26), goals: [goal]))

                #expect(overview.card.title == "休みはあと 1 日")
            }

            @Test("戻る日からは、いつもの目標に戻り、グラフの1日の目安も戻ること")
            func returnsOnResumesDay() throws {
                let (estimates, guides) = EnergyChart.records(
                    goal,
                    [
                        (GoalOverviewTests.day(10, 1), 2190, 1880),
                        (GoalOverviewTests.day(10, 12), 2160, 1860),
                        (GoalOverviewTests.day(10, 19), 2140, 1850),
                    ])
                let overview = try #require(
                    GoalOverviewTests.overview(
                        today: GoalOverviewTests.day(10, 27), goals: [goal], dailyGuides: guides,
                        expenditureEstimates: estimates))

                #expect(overview.ease == .offered)
                #expect(overview.card.title == "12月24日までに 68.0 kg")
                #expect(overview.currentDailyGuideSince == "10月19日から")
                #expect(
                    overview.energyChart?.graph?.points.map(\.dailyGuideKilocalories)
                        == [1880, 1860, 1850, 2200, 1850])
            }
        }
    }
}
