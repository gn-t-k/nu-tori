#if DEBUG
    import Foundation
    import NuToriAPI

    extension MealCorrection {
        static let sampleHalvedCurry = sample(
            "カレーライス", .dishQuantity(.init(unit: "人前", from: 1, to: 0.5)))

        static let sampleEveryChange = [
            sample("鶏肉と彩り野菜の黒酢あん定食", .dishQuantity(.init(unit: "人前", from: 1, to: 0.5))),
            sample("納豆ごはん", .dishName(to: "卵かけごはん")),
            sample("味噌汁", .dishDeletion),
            sample(
                "ご飯",
                .ingredientQuantity(
                    .init(ingredientId: UUID(), dishName: "親子丼"),
                    .init(unit: "g", from: 200, to: 250))),
            sample(
                "ドレッシング",
                .ingredientDeletion(.init(ingredientId: UUID(), dishName: "シーザーサラダ"))),
        ]

        private static func sample(_ name: String, _ change: Change) -> MealCorrection {
            MealCorrection(mealId: UUID(), dishId: UUID(), name: name, change: change)
        }
    }
#endif
