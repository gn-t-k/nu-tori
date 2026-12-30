import Foundation
import NuToriCore
import Testing

extension TimelineTests {
    @Suite("App Store の評価のお願い")
    struct PlacingAppStoreRatingGuide {
        static let guideId = "app-store-rating-guide"
        static let firstMonday = CalendarDay(year: 2026, month: 10, day: 5)
        static let secondMonday = CalendarDay(year: 2026, month: 10, day: 12)
        static let thirdMonday = CalendarDay(year: 2026, month: 10, day: 19)

        static func meals(onOctober days: some Sequence<Int>) throws -> [MealCard] {
            try days.map {
                try .fixture(
                    eatenAt: String(format: "2026-10-%02dT12:10:00+09:00", $0), status: .estimated)
            }
        }

        static func timeline(
            deferredOn mondays: [CalendarDay], meals: [MealCard]
        ) throws -> Timeline {
            let scene = try WeeklyReviewScene()
            return scene.timeline(
                reviews: try mondays.map {
                    try scene.deferred(
                        effectiveOn: $0,
                        reviewedAt: String(format: "2026-10-%02dT06:10:00+09:00", $0.day))
                },
                weightRecords: [], meals: meals, today: try #require(mondays.last))
        }

        static func guideDays(in timeline: Timeline) -> [CalendarDay] {
            timeline.days.flatMap { day in
                day.items.filter { $0.id == guideId }.map { _ in day.day }
            }
        }

        @Test("1日の目安が変わった週は、変更の知らせの下に置くこと")
        func isPlacedBelowChangeNotice() throws {
            let scene = try WeeklyReviewScene()
            let review = try scene.reviewed(
                effectiveOn: Self.secondMonday, reviewedAt: "2026-10-12T06:10:00+09:00",
                guide: scene.reviewedGuide, estimate: scene.reviewedEstimate,
                mainReason: .expenditureChange)
            let timeline = scene.timeline(
                reviews: [review], weightRecords: [], meals: try Self.meals(onOctober: 5...9),
                today: Self.secondMonday)
            #expect(
                WeeklyReviewScene.itemIds(on: Self.secondMonday, in: timeline) == [
                    "weekly-review-\(review.id.uuidString)",
                    "daily-guide-change-\(review.id.uuidString)",
                    Self.guideId,
                ])
        }

        @Test("見送った週も、振り返りのカードの下に置くこと")
        func isPlacedOnDeferredWeek() throws {
            let timeline = try Self.timeline(
                deferredOn: [Self.secondMonday], meals: Self.meals(onOctober: 5...9))
            let ids = WeeklyReviewScene.itemIds(on: Self.secondMonday, in: timeline)
            #expect(ids.count == 2)
            #expect(ids.last == Self.guideId)
        }

        @Test("条件を満たす週が続いても、最初の週にだけ置くこと")
        func isPlacedOnlyOnce() throws {
            let timeline = try Self.timeline(
                deferredOn: [Self.secondMonday, Self.thirdMonday],
                meals: Self.meals(onOctober: 5...18))
            #expect(Self.guideDays(in: timeline) == [Self.secondMonday])
        }

        @Test("使い始めて7日たたない週は、食事が5日あっても置かず、次の週に置くこと")
        func waitsForSevenDays() throws {
            let timeline = try Self.timeline(
                deferredOn: [Self.firstMonday, Self.secondMonday],
                meals: Self.meals(onOctober: 1...5))
            #expect(Self.guideDays(in: timeline) == [Self.secondMonday])
        }

        @Test("食事を記録した日が4日のあいだは置かず、5日になった週に置くこと")
        func waitsForFiveMealDays() throws {
            let timeline = try Self.timeline(
                deferredOn: [Self.secondMonday, Self.thirdMonday],
                meals: Self.meals(onOctober: [5, 6, 7, 8, 8, 12]))
            #expect(Self.guideDays(in: timeline) == [Self.thirdMonday])
        }

        @Test("使い始めた日からちょうど7日の週に置くこと")
        func isPlacedOnSeventhDay() throws {
            let scene = try WeeklyReviewScene()
            let review = try scene.deferred(
                effectiveOn: CalendarDay(year: 2026, month: 10, day: 8),
                reviewedAt: "2026-10-08T06:10:00+09:00")
            let timeline = scene.timeline(
                reviews: [review], weightRecords: [], meals: try Self.meals(onOctober: 1...5),
                today: CalendarDay(year: 2026, month: 10, day: 8))
            #expect(Self.guideDays(in: timeline).map(\.day) == [8])
        }
    }
}
