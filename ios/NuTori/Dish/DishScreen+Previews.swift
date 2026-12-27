#if DEBUG
    import Foundation
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: DishScreen.Sample.allCases) { sample in
        let base = MealCard.sampleEstimated(.sample(on: .sampleToday, at: 12, 10))
        let shown = sample.shownDish(in: base)
        let offer = MealEditOffer(card: sample.card(from: base, shown: shown)).dishScreen(
            dishId: shown.id, rejectedLines: sample.rejectedLines(of: shown, in: base))
        NavigationStack {
            if let offer {
                DishScreen(
                    offer: offer,
                    performEdit: { _ in },
                    deleteMeal: {},
                    confirmsMealDeletion: sample.confirmsMealDeletion)
            }
        }
    }

    extension DishScreen {
        fileprivate enum Sample: CaseIterable {
            case estimated
            case quantityCorrected
            case estimating
            case deferredToNextDay
            case unestimable
            case nutritionEntered
            case addingIngredient
            case ingredientNotAdded
            case added
            case rejectedQuantity
            case confirmingMealDeletion

            func shownDish(in base: MealCard) -> Dish {
                let oyakodon = base.contents.dishes[0].dish
                switch self {
                case .estimated, .estimating, .deferredToNextDay, .unestimable, .nutritionEntered,
                    .addingIngredient, .ingredientNotAdded, .rejectedQuantity,
                    .confirmingMealDeletion:
                    return oyakodon
                case .quantityCorrected:
                    return Dish(
                        id: oyakodon.id, mealId: oyakodon.mealId, name: oyakodon.name,
                        quantity: Dish.Quantity(value: 1.5, unit: "杯", source: .corrected),
                        positionInMeal: 0, version: 2)
                case .added:
                    return Dish(
                        id: UUID(), mealId: oyakodon.mealId, name: "サラダ", quantity: nil,
                        positionInMeal: 2, version: 1)
                }
            }

            func card(from base: MealCard, shown: Dish) -> MealCard {
                let others = base.contents.dishes.filter { $0.dish.id != shown.id }
                let kept = self == .confirmingMealDeletion ? [] : others
                let shownIngredients: [Ingredient] =
                    switch self {
                    case .unestimable: []
                    case .nutritionEntered: [Self.entered(in: shown)]
                    case .estimated, .quantityCorrected, .estimating, .deferredToNextDay,
                        .addingIngredient, .ingredientNotAdded, .added, .rejectedQuantity,
                        .confirmingMealDeletion:
                        base.contents.dishes.first { $0.dish.id == shown.id }?.ingredients ?? []
                    }
                return MealCard(
                    meal: base.meal, status: .estimated, recordedOnThisDevice: true,
                    dishes: [shown] + kept.map(\.dish),
                    ingredients: shownIngredients + kept.flatMap(\.ingredients),
                    dishEstimationStatuses: dishEstimationStatus.map { [shown.id: $0] } ?? [:],
                    unsentDishWrites: self == .added ? [shown.id: .estimation] : [:])
            }

            private static func entered(in dish: Dish) -> Ingredient {
                Ingredient(
                    id: UUID(), dishId: dish.id, name: dish.name, quantity: 1,
                    quantitySource: .corrected, unit: "杯", edibleGramsPerUnit: 1,
                    positionInDish: 0, nutrientSource: .entered(basisGrams: 1),
                    nutrients: [.energyKcal: 720, .proteinG: 30, .fatG: 18],
                    addedByUser: true)
            }

            private var dishEstimationStatus: DishEstimationStatus? {
                switch self {
                case .estimated, .quantityCorrected, .nutritionEntered, .added, .rejectedQuantity,
                    .confirmingMealDeletion:
                    nil
                case .estimating: .estimating
                case .deferredToNextDay: .deferredToNextDay
                case .unestimable: .noDishes
                case .addingIngredient:
                    DishEstimationStatus(
                        stage: .estimating,
                        ingredientAddition: .init(name: "ゆで卵", failed: false))
                case .ingredientNotAdded:
                    DishEstimationStatus(
                        stage: .estimated, ingredientAddition: .init(name: "ゆで卵", failed: true))
                }
            }

            var confirmsMealDeletion: Bool { self == .confirmingMealDeletion }

            func rejectedLines(of dish: Dish, in card: MealCard) -> [RejectedLine] {
                guard self == .rejectedQuantity else { return [] }
                return [
                    .meal(
                        RejectedMealLine(
                            meal: card.meal,
                            subject: .dishQuantity(
                                RejectedMealLine.DishPlace(
                                    id: dish.id, name: dish.name,
                                    positionInMeal: dish.positionInMeal),
                                attempted: 1.5, unit: "杯")))
                ]
            }
        }
    }
#endif
