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
            case added
            case rejectedQuantity
            case confirmingMealDeletion

            func shownDish(in base: MealCard) -> Dish {
                let oyakodon = base.contents.dishes[0].dish
                switch self {
                case .estimated, .estimating, .deferredToNextDay, .unestimable, .rejectedQuantity,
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
                let shownIngredients =
                    base.contents.dishes.first { $0.dish.id == shown.id }?.ingredients ?? []
                return MealCard(
                    meal: base.meal, status: .estimated, recordedOnThisDevice: true,
                    dishes: [shown] + kept.map(\.dish),
                    ingredients: (self == .unestimable ? [] : shownIngredients)
                        + kept.flatMap(\.ingredients),
                    dishEstimationStatuses: dishEstimationStatus.map { [shown.id: $0] } ?? [:],
                    unsentDishIds: self == .added ? [shown.id] : [])
            }

            private var dishEstimationStatus: DishEstimationStatus? {
                switch self {
                case .estimated, .quantityCorrected, .added, .rejectedQuantity,
                    .confirmingMealDeletion:
                    nil
                case .estimating: .estimating
                case .deferredToNextDay: .deferredToNextDay
                case .unestimable: .noDishes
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
