import Foundation
import NuToriCore
import Testing

@Suite("2週間の平均に入れる日を、サーバーと同じに見分ける")
struct RecordedEnergyIntakeTests {
    static let known = TwoWeekSummaryTests.meal

    static func mealBesideUnknownDish(
        status: DishEstimationStatus, ingredients: [Ingredient] = []
    ) throws -> MealCard {
        let instant = "\(TwoWeekSummaryTests.today.advanced(by: -6).yearMonthDay)T12:00:00+09:00"
        let meal = try Meal.fixture(eatenAt: instant, sentAt: instant)
        let set = Dish.fixture(mealId: meal.id, name: "定食")
        let other = Dish.fixture(mealId: meal.id, name: "料理でないもの", positionInMeal: 1)
        return MealCard(
            meal: meal, status: .estimated, recordedOnThisDevice: true, dishes: [set, other],
            ingredients: [.fixture(dishId: set.id, nutrients: known)]
                + ingredients.map {
                    .fixture(dishId: other.id, nutrients: $0.nutrients, addedByUser: true)
                },
            dishEstimationStatuses: [other.id: status], unsentDishWrites: [:])
    }

    static func summary(ofSixthDay sixthDay: MealCard) throws -> TwoWeekSummary? {
        try TimelineSnapshot.fixture(
            meals: try (1...5).map {
                try TwoWeekSummaryTests.card($0, [.fixture(nutrients: known)])
            } + [
                sixthDay,
                try TwoWeekSummaryTests.card(
                    7,
                    [
                        .fixture(nutrients: [
                            .energyKcal: 300, .proteinG: 1, .fatG: 1, .carbohydrateG: 1,
                        ])
                    ]),
            ]
        ).twoWeekSummary
    }

    static func average(ofSixthDay sixthDay: MealCard) throws -> TwoWeekAverage {
        guard case .average(let average) = try #require(try summary(ofSixthDay: sixthDay))
        else { throw TwoWeekSummaryTests.NoAverage() }
        return average
    }

    @Test("料理なしになった料理のある日は、比べる日には数え、平均には入れないこと")
    func countsNoDishesAsCompared() throws {
        let average = try Self.average(ofSixthDay: Self.mealBesideUnknownDish(status: .noDishes))

        #expect(average.dayCount == 5)
        #expect(average.kilocalories == "800 kcal")
    }

    @Test("推定できなかった料理のある日は、比べる日にも数えないこと")
    func omitsFailedDish() throws {
        let average = try Self.average(ofSixthDay: Self.mealBesideUnknownDish(status: .failed))

        #expect(average.dayCount == 6)
        #expect(average.kilocalories == "717 kcal")
    }

    @Test("料理なしになった料理に自分で足した材料だけがある日は、比べる日にも数えないこと")
    func omitsOnlyAddedIngredients() throws {
        let average = try Self.average(
            ofSixthDay: Self.mealBesideUnknownDish(
                status: .noDishes, ingredients: [.fixture(nutrients: Self.known)]))

        #expect(average.dayCount == 6)
    }

    @Test("料理が残っていない推定できた食事は、0 kcal の食事と見ること")
    func countsEmptyMeal() throws {
        let instant = "\(TwoWeekSummaryTests.today.advanced(by: -6).yearMonthDay)T12:00:00+09:00"
        let empty = MealCard(
            meal: try Meal.fixture(eatenAt: instant, sentAt: instant), status: .estimated,
            recordedOnThisDevice: true, dishes: [], ingredients: [],
            dishEstimationStatuses: [:], unsentDishWrites: [:])
        let snapshot = try TimelineSnapshot.fixture(
            meals: try (1...6).map {
                try TwoWeekSummaryTests.card($0, [.fixture(nutrients: Self.known)])
            } + [empty])
        guard case .average(let average) = try #require(snapshot.twoWeekSummary) else {
            throw TwoWeekSummaryTests.NoAverage()
        }

        #expect(average.dayCount == 6)
    }

    @Test("写真の推定に失敗し、料理を自分で足した食事のある日は、平均に入れないこと")
    func omitsFailedMeal() throws {
        let instant = "\(TwoWeekSummaryTests.today.advanced(by: -4).yearMonthDay)T12:00:00+09:00"
        let meal = try Meal.fixture(eatenAt: instant, sentAt: instant)
        let dish = Dish.fixture(mealId: meal.id)
        let failed = MealCard(
            meal: meal, status: .failed, recordedOnThisDevice: true, dishes: [dish],
            ingredients: [.fixture(dishId: dish.id, nutrients: Self.known)],
            dishEstimationStatuses: [:], unsentDishWrites: [:])
        let snapshot = try TimelineSnapshot.fixture(
            meals: try (1...3).map {
                try TwoWeekSummaryTests.card($0, [.fixture(nutrients: Self.known)])
            } + [failed])

        #expect(snapshot.twoWeekSummary == .collecting(fullyRecordedDayCount: 3))
    }
}
