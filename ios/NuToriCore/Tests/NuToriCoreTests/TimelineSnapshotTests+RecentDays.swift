import Foundation
import NuToriCore
import Testing

extension TimelineSnapshotTests {
    @Suite("初回の取得の途中で、最近の日だけがそろっているとき")
    struct RecentDays {
        static func october(_ day: Int) -> CalendarDay {
            CalendarDay(year: 2026, month: 10, day: day)
        }

        static func snapshot(
            completeFrom: CalendarDay, meals: [MealCard] = [],
            weeklyReviews: [WeeklyReview] = [], scene: WeeklyReviewScene? = nil
        ) throws -> TimelineSnapshot {
            try .fixture(
                meals: meals, goals: (scene?.goal).map { [$0] } ?? [],
                dailyGuides: (scene?.initialGuide).map { [$0] } ?? [],
                weeklyReviews: weeklyReviews,
                initialPull: .recentDays(completeFrom: completeFrom, startedDay: october(1)))
        }

        @Suite("そろっている日と、まだの日に食事があるとき")
        struct MealsOnBothSides {
            let shown: MealCard
            let snapshot: TimelineSnapshot

            init() throws {
                shown = try .fixture(eatenAt: "2026-10-31T12:00:00+09:00", status: .estimated)
                snapshot = try RecentDays.snapshot(
                    completeFrom: october(30),
                    meals: [
                        shown,
                        try .fixture(eatenAt: "2026-10-29T12:00:00+09:00", status: .estimated),
                    ])
            }

            @Test("そろっている日からだけ並べ、前の日を待っていると示すこと")
            func showsCompleteDaysOnly() throws {
                let timeline = try #require(snapshot.timeline)

                #expect(timeline.dayRange.lowerBound == october(30))
                #expect(timeline.days.first?.day == october(30))
                #expect(timeline.awaitsEarlierDays)
                #expect(snapshot.meals == [shown])
            }

            @Test("使い始めた日は、そろっている日に寄せないこと")
            func keepsFirstDay() {
                #expect(snapshot.firstDay == october(1))
            }

            @Test("文で記録した食事があるかを、まだ決めないこと")
            func leavesWrittenMealUndecided() {
                #expect(snapshot.hasWrittenMeal == nil)
            }
        }

        @Suite("前に記録した食事を、そろっている日へ直してあるとき")
        struct MovedMeal {
            @Test("料理が届いていないことがあるので、その日までは見せないこと")
            func hidesThroughMovedDay() throws {
                let snapshot = try RecentDays.snapshot(
                    completeFrom: october(29),
                    meals: [
                        try .fixture(
                            eatenAt: "2026-10-31T12:00:00+09:00",
                            sentAt: "2026-10-20T12:00:00+09:00", status: nil)
                    ])

                #expect(
                    snapshot.timeline?.dayRange.lowerBound
                        == CalendarDay(year: 2026, month: 11, day: 1))
                #expect(snapshot.meals.isEmpty)
            }
        }

        @Suite("週の振り返りが描く前の週が、まだそろっていないとき")
        struct ReviewOfIncompleteWeek {
            let snapshot: TimelineSnapshot

            init() throws {
                let scene = try WeeklyReviewScene()
                snapshot = try RecentDays.snapshot(
                    completeFrom: october(24),
                    weeklyReviews: [
                        try scene.deferred(
                            effectiveOn: october(26), reviewedAt: "2026-10-26T06:10:00+09:00")
                    ],
                    scene: scene)
            }

            @Test("振り返りの次の日から見せること")
            func startsAfterReview() {
                #expect(snapshot.timeline?.dayRange.lowerBound == october(27))
            }

            @Test("そろっていない前の週へ進ませないこと")
            func offersNoPreviousWeek() throws {
                #expect(
                    try #require(snapshot.weekRecap(monday: october(26))).previousMonday == nil)
            }

            @Test("そろっていない週の振り返りを開かせないこと")
            func hidesRecap() {
                #expect(snapshot.weekRecap(monday: october(19)) == nil)
                #expect(snapshot.weekRecap(monday: october(26)) != nil)
            }
        }

        @Test("最初に条件を満たす週がまだ分からないので、App Store の評価をお願いしないこと")
        func doesNotAskForRating() throws {
            let scene = try WeeklyReviewScene()
            let meals = try (19...25).map {
                try MealCard.fixture(
                    eatenAt: "2026-10-\($0)T12:10:00+09:00", status: .estimated)
            }
            let snapshot = try Self.snapshot(
                completeFrom: Self.october(19), meals: meals,
                weeklyReviews: [
                    try scene.deferred(
                        effectiveOn: Self.october(26), reviewedAt: "2026-10-26T06:10:00+09:00")
                ],
                scene: scene)
            let ids = try #require(snapshot.timeline).days.flatMap(\.items).map(\.id)

            #expect(ids.contains { $0.hasPrefix("weekly-review-") })
            #expect(!ids.contains("app-store-rating-guide"))
        }

        @Test("今日がまだそろっていなければ、タイムラインを組まないこと")
        func waitsForToday() throws {
            let tomorrow = TimelineSnapshot.fixtureToday.advanced(by: 1)
            let snapshot = try Self.snapshot(completeFrom: tomorrow)

            #expect(snapshot.timeline == nil)
        }

        @Test("使い始めた日からそろっていれば、前の日を待っていると示さないこと")
        func showsAllDaysWhenComplete() throws {
            let timeline = try #require(try Self.snapshot(completeFrom: Self.october(1)).timeline)

            #expect(timeline.dayRange.lowerBound == Self.october(1))
            #expect(!timeline.awaitsEarlierDays)
        }

        @Test("食事が1つも見えなくても、最初の食事の記録を勧めないこと")
        func doesNotAskFirstMeal() throws {
            #expect(try !Self.snapshot(completeFrom: Self.october(30)).asksFirstMeal)
        }
    }
}
