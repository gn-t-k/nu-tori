#if DEBUG
    import Foundation
    import NuToriCore

    extension UsualDishCandidate {
        static let samples: [UsualDishCandidate] = {
            let names =
                ["プロテイン", "バナナ", "味噌汁"] + (1...20).map { "作り置きのおかず \($0)" }
                + ["ギリシャヨーグルト"]
            let card = MealCard.sampleEstimated(.sample(on: .sampleToday, at: 7, 30))
            let source = card.contents.dishes[0]
            let dishes = names.enumerated().map { position, name in
                Dish(
                    id: UUID(), mealId: card.meal.id, name: name,
                    quantity: source.dish.quantity, positionInMeal: position, version: 1)
            }
            let ingredients = dishes.flatMap { dish in
                source.ingredients.map {
                    Ingredient(
                        id: UUID(), dishId: dish.id, name: $0.name, quantity: $0.quantity,
                        quantitySource: $0.quantitySource, unit: $0.unit,
                        edibleGramsPerUnit: $0.edibleGramsPerUnit,
                        positionInDish: $0.positionInDish, nutrientSource: $0.nutrientSource,
                        nutrients: $0.nutrients, addedByUser: false)
                }
            }
            let samples = MealCard(
                meal: card.meal, status: .estimated, recordedOnThisDevice: true,
                dishes: dishes, ingredients: ingredients, dishEstimationStatuses: [:],
                unsentDishWrites: [:])
            return UsualDishCandidate.candidates(
                of: UsualDishes(dishIds: dishes.map(\.id)), among: [samples])
        }()
    }
#endif
