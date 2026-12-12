#if DEBUG
    import Foundation
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: UsualDishesSheet.Sample.allCases) { sample in
        // シートに載せると、出てくる途中の動きを描いてしまう
        UsualDishesSheet(choices: sample.choices, onRecord: { _ in })
    }

    extension UsualDishesSheet {
        fileprivate enum Sample: CaseIterable {
            case few
            case many
            case chosen
            case filtered
            case filteredToNothing

            var choices: UsualDishChoices {
                switch self {
                case .few:
                    UsualDishChoices(candidates: Array(Self.candidates.prefix(3)))
                case .many:
                    UsualDishChoices(candidates: Self.candidates)
                case .chosen:
                    Self.choosing(Self.candidates.prefix(2))
                case .filtered:
                    Self.filtering(
                        Self.choosing(Self.candidates.prefix(1)), with: "ヨーグルト")
                case .filteredToNothing:
                    Self.filtering(UsualDishChoices(candidates: Self.candidates), with: "ハンバーグ")
                }
            }

            private static func choosing(_ chosen: ArraySlice<UsualDishCandidate>)
                -> UsualDishChoices
            {
                var choices = UsualDishChoices(candidates: candidates)
                for candidate in chosen {
                    choices.toggle(candidate)
                }
                return choices
            }

            private static func filtering(_ choices: UsualDishChoices, with text: String)
                -> UsualDishChoices
            {
                var filtered = choices
                filtered.filterText = text
                return filtered
            }

            // 21 件目以降にも、名前で絞ると出る料理（ギリシャヨーグルト）を置く
            private static let candidates: [UsualDishCandidate] = {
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
                            nutrients: $0.nutrients)
                    }
                }
                let samples = MealCard(
                    meal: card.meal, status: .estimated, recordedOnThisDevice: true,
                    dishes: dishes, ingredients: ingredients, dishEstimationStatuses: [:],
                    unsentDishIds: [])
                return UsualDishCandidate.candidates(
                    of: UsualDishes(dishIds: dishes.map(\.id)), among: [samples])
            }()
        }
    }
#endif
