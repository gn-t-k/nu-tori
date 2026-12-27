import Foundation
import NuToriCore
import Testing

@Suite("材料を足している料理と、足した材料だけが残った料理")
struct MealCardIngredientAdditionTests {
    static let mealId = UUID(uuidString: "00000000-0000-4000-8000-0000000000f1")!
    static let curryId = UUID(uuidString: "00000000-0000-4000-8000-0000000000d1")!
    static let soupId = UUID(uuidString: "00000000-0000-4000-8000-0000000000d2")!

    static func card(
        soupStatus: DishEstimationStatus?, unsent: UnsentDishWrite? = nil,
        soupIngredients: [Ingredient] = [
            .fixture(dishId: soupId, name: "味噌", nutrients: [.energyKcal: 40])
        ]
    ) throws -> MealCard {
        MealCard(
            meal: try .fixture(
                eatenAt: "2026-09-24T12:10:00+09:00", sentAt: "2026-09-24T12:11:00+09:00",
                id: mealId),
            status: .estimated, recordedOnThisDevice: false,
            dishes: [
                .fixture(id: curryId, mealId: mealId, name: "カレー"),
                .fixture(id: soupId, mealId: mealId, name: "味噌汁", positionInMeal: 1),
            ],
            ingredients: [.fixture(dishId: curryId, nutrients: [.energyKcal: 600])]
                + soupIngredients,
            dishEstimationStatuses: soupStatus.map { [soupId: $0] } ?? [:],
            unsentDishWrites: unsent.map { [soupId: $0] } ?? [:])
    }

    static func adding(_ stage: DishEstimationStatus.Stage) -> DishEstimationStatus {
        DishEstimationStatus(
            stage: stage, ingredientAddition: .init(name: "豆腐", failed: false))
    }

    static func soup(of card: MealCard) throws -> DishContents {
        try #require(card.contents.dishes.first { $0.dish.id == soupId })
    }

    static let egg = Ingredient.fixture(
        dishId: soupId, name: "ゆで卵", nutrientSource: .entered(basisGrams: 100),
        nutrients: [.energyKcal: 76], addedByUser: true)

    @Suite("足す材料の推定を待っているとき")
    struct Waiting {
        @Test("料理の行に、前の量と、分かる分の「以上」の kcal と、待ちの1行を出すこと")
        func showsKnownPartOnRow() throws {
            let row = try soup(of: card(soupStatus: adding(.estimating))).row

            #expect(row.quantity == "1杯")
            #expect(row.kilocalories == "40 kcal 以上")
            #expect(row.note == .estimating)
        }

        @Test("食事と日の合計にも、分かる分を足して「以上」を付けること")
        func totalsAreLowerBound() throws {
            let card = try card(soupStatus: adding(.estimating))

            #expect(card.nutrition.estimatedTotals?[.energyKcal] == .atLeast(640))
            #expect(DayFood(meals: [card]).figures?.totals[.energyKcal] == .atLeast(640))
        }

        @Test("翌日に推定とサブスクリプションを待つあいだも、料理を足すときと同じ文を出すこと")
        func sharesNotesWithAddedDish() throws {
            let deferred = try soup(of: card(soupStatus: adding(.deferredToNextDay)))
            let awaiting = try soup(of: card(soupStatus: adding(.awaitingSubscription)))

            #expect(deferred.row.note?.text == "今日はもう推定できないため、明日推定します")
            #expect(awaiting.row.note?.text == "サブスクリプションを始めると推定します")
        }

        @Test("材料が1つも無い料理では、kcal を「—」にし、食事の合計にはほかの料理だけを足すこと")
        func hasNoKnownPartWithoutIngredients() throws {
            let card = try card(soupStatus: adding(.estimating), soupIngredients: [])

            #expect(try soup(of: card).row.kilocalories == "—")
            #expect(card.nutrition.estimatedTotals?[.energyKcal] == .atLeast(600))
        }
    }

    @Suite("推定し直しが通らなかった料理に、足した材料が残っているとき")
    struct UnestimableWithAddedIngredient {
        @Test("足した材料の分を「以上」で出し、食事と日の合計にも同じに足すこと")
        func countsAddedIngredient() throws {
            let card = try card(soupStatus: .noDishes, soupIngredients: [egg])
            let soup = try soup(of: card)

            #expect(soup.showsIngredientsAndNutrients)
            #expect(soup.ingredients == [egg])
            #expect(soup.row.kilocalories == "76 kcal 以上")
            #expect(soup.row.note == .unestimable)
            #expect(card.nutrition.estimatedTotals?[.energyKcal] == .atLeast(676))
            #expect(DayFood(meals: [card]).figures?.totals[.energyKcal] == .atLeast(676))
        }
    }

    @Suite("数字を入れた書き込みが、まだ送れていないとき")
    struct EntryUnsent {
        @Test("前に推定できなかった料理でも、入れた材料の値をそのまま出すこと")
        func settlesUnestimableDish() throws {
            let card = try card(
                soupStatus: .failed, unsent: .ingredientEntry, soupIngredients: [egg])

            #expect(try soup(of: card).row.kilocalories == "76 kcal")
            #expect(card.nutrition.estimatedTotals?[.energyKcal] == .exactly(676))
        }
    }

    @Suite("足す材料を推定できなかったとき")
    struct AdditionFailed {
        static let status = DishEstimationStatus(
            stage: .estimated, ingredientAddition: .init(name: "豆腐", failed: true))

        @Test("もとの材料と合計を変えず、足せなかった名前を持つこと")
        func keepsTotals() throws {
            let card = try card(soupStatus: Self.status)

            #expect(try soup(of: card).failedAdditionName == "豆腐")
            #expect(try soup(of: card).progress == .settled)
            #expect(card.nutrition.estimatedTotals?[.energyKcal] == .exactly(640))
        }

        @Test("そのあと数字を入れて足すと、送る前から、足せなかった名前を外すこと")
        func clearsByUnsentEntry() throws {
            let card = try card(soupStatus: Self.status, unsent: .ingredientEntry)

            #expect(try soup(of: card).failedAdditionName == nil)
        }
    }
}
