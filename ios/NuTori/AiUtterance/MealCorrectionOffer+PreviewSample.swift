#if DEBUG
    import Foundation
    import NuToriAPI
    import NuToriCore

    extension MealCorrectionOffer {
        static func sampleHalvedCurry(isApplied: Bool) -> MealCorrectionOffer? {
            MealCorrectionOffer(lines: [
                Line(
                    correction: .dishQuantity(
                        dishId: UUID(), name: "カレーライス",
                        change: .init(unit: "人前", from: 1, to: 0.5)),
                    dishNameOfIngredient: nil, isApplied: isApplied)
            ])
        }

        static func sampleEveryType(appliedCount: Int) -> MealCorrectionOffer? {
            let corrections: [(MealCorrection, dishNameOfIngredient: String?)] = [
                (
                    .dishQuantity(
                        dishId: UUID(), name: "鶏肉と彩り野菜の黒酢あん定食",
                        change: .init(unit: "人前", from: 1, to: 0.5)), nil
                ),
                (.dishName(dishId: UUID(), name: "納豆ごはん", toName: "卵かけごはん"), nil),
                (.dishDeletion(dishId: UUID(), name: "味噌汁"), nil),
                (
                    .ingredientQuantity(
                        ingredientId: UUID(), name: "ご飯",
                        change: .init(unit: "g", from: 200, to: 250)), "親子丼"
                ),
                (.ingredientDeletion(ingredientId: UUID(), name: "ドレッシング"), "シーザーサラダ"),
            ]
            return MealCorrectionOffer(
                lines: corrections.enumerated().map { index, sample in
                    Line(
                        correction: sample.0, dishNameOfIngredient: sample.dishNameOfIngredient,
                        isApplied: index < appliedCount)
                })
        }
    }
#endif
