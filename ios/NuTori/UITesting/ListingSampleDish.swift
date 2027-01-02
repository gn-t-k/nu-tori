#if DEBUG
    import Foundation
    import NuToriAPI

    // 栄養の値は成分表（`server/src/domain/food-composition/food-composition-table.json`）の食品番号の可食部 100 g あたりで、料理・材料・量は `site/src/pages/landing-a/landing-a-examples.json` とそろえる
    nonisolated struct ListingSampleDish: Sendable {
        let name: String
        let quantityValue: Double
        let quantityUnit: String
        let ingredients: [Ingredient]

        struct Ingredient: Sendable {
            let name: String
            let quantity: Double
            let unit: String
            let edibleGramsPerUnit: Double
            let source: SyncedIngredient.NutrientSource
            let nutrients: [String: Double]
        }

        static let onigiri = ListingSampleDish(
            name: "おにぎり", quantityValue: 2, quantityUnit: "個",
            ingredients: [
                rice(grams: 200),
                .init(
                    name: "焼きのり", quantity: 2, unit: "g", edibleGramsPerUnit: 1,
                    source: .foodComposition(foodNumber: "09004"),
                    nutrients: nutrients(297, 32, 2.2, 1.7)),
            ])

        static let oyakodon = ListingSampleDish(
            name: "親子丼", quantityValue: 1, quantityUnit: "杯",
            ingredients: [
                rice(grams: 200),
                .init(
                    name: "鶏もも肉", quantity: 80, unit: "g", edibleGramsPerUnit: 1,
                    source: .foodComposition(foodNumber: "11221"),
                    nutrients: nutrients(190, 17, 13.5, 0)),
                .init(
                    name: "卵", quantity: 1, unit: "個", edibleGramsPerUnit: 50,
                    source: .foodComposition(foodNumber: "12004"),
                    nutrients: nutrients(142, 11.3, 9.3, 0.3)),
                .init(
                    name: "割り下", quantity: 30, unit: "ml", edibleGramsPerUnit: 1,
                    source: .estimated, nutrients: nutrients(110, 2, 0, 22)),
            ])

        static let curry = ListingSampleDish(
            name: "カレーライス", quantityValue: 1, quantityUnit: "皿",
            ingredients: [
                rice(grams: 200),
                composition("豚かたまり肉", grams: 90, "11115", nutrients(201, 18.5, 14, 0.2)),
                composition("たまねぎ", grams: 50, "06153", nutrients(33, 0.7, 0, 6.9)),
                composition("にんじん", grams: 20, "06214", nutrients(32, 0.5, 0.1, 5.9)),
                composition("カレールウ", grams: 20, "17051", nutrients(474, 5.7, 32.8, 35.1)),
                composition("調合油", grams: 5, "14006", nutrients(886, 0, 97.2, 2.8)),
            ])

        static let ochazuke = ListingSampleDish(
            name: "お茶漬け", quantityValue: 1, quantityUnit: "杯",
            ingredients: [
                rice(grams: 150),
                composition("お茶漬けの素", grams: 6, "17125", nutrients(251, 18, 2.7, 27.9)),
                .init(
                    name: "緑茶", quantity: 150, unit: "ml", edibleGramsPerUnit: 1,
                    source: .foodComposition(foodNumber: "16037"),
                    nutrients: nutrients(2, 0.2, 0, 0.3)),
            ])

        // ここからは LP の見本に無い料理で、栄養の値は上と同じ成分表の食品番号の値
        static let karaage = single(
            "鶏の唐揚げ", quantity: 1, unit: "皿", ingredient: "鶏の唐揚げ", grams: 150,
            foodNumber: "11289", nutrients(307, 20.5, 17.2, 13))

        static let gyoza = single(
            "ぎょうざ", quantity: 6, unit: "個", ingredient: "ぎょうざ", grams: 150,
            foodNumber: "18002", nutrients(209, 5.8, 10, 19.7))

        static let fries = single(
            "フライドポテト", quantity: 1, unit: "皿", ingredient: "フライドポテト", grams: 100,
            foodNumber: "02020", nutrients(229, 2.3, 10.3, 25))

        static let beer = ListingSampleDish(
            name: "ビール", quantityValue: 2, quantityUnit: "杯",
            ingredients: [
                .init(
                    name: "ビール", quantity: 700, unit: "ml", edibleGramsPerUnit: 1,
                    source: .foodComposition(foodNumber: "16006"),
                    nutrients: nutrients(39, 0.2, 0, 0))
            ])

        static let chocolate = single(
            "チョコレート", quantity: 1, unit: "枚", ingredient: "ミルクチョコレート", grams: 50,
            foodNumber: "15116", nutrients(550, 5.8, 32.8, 56.5))

        // 架空の商品で、値は写真（`site/public/landing-a/granola-bar.webp`）の栄養成分表示とそろえる
        static let granolaBar = ListingSampleDish(
            name: "グラノーラバー", quantityValue: 1, quantityUnit: "本",
            ingredients: [
                .init(
                    name: "グラノーラバー", quantity: 1, unit: "本", edibleGramsPerUnit: 35,
                    source: .nutritionLabel(basisGrams: 35),
                    nutrients: nutrients(162, 5, 6, 22))
            ])

        func changes(mealId: UUID, position: Int, id: (Int) -> UUID) -> [SyncChange] {
            let dishId = id(0)
            return [
                .dish(
                    SyncedDish(
                        id: dishId, mealId: mealId, name: name,
                        quantity: .init(
                            value: quantityValue, unit: quantityUnit, source: .estimated),
                        positionInMeal: position, version: 1))
            ]
                + ingredients.enumerated().map { index, ingredient in
                    .ingredient(
                        SyncedIngredient(
                            id: id(index + 1), dishId: dishId, name: ingredient.name,
                            quantity: ingredient.quantity, quantitySource: .estimated,
                            unit: ingredient.unit,
                            edibleGramsPerUnit: ingredient.edibleGramsPerUnit,
                            positionInDish: index, nutrientSource: ingredient.source,
                            nutrients: ingredient.nutrients.merging(
                                ListingSampleMicronutrients.of(ingredient.source)
                            ) { $1 }))
                }
        }

        private static func single(
            _ name: String, quantity: Double, unit: String, ingredient: String, grams: Double,
            foodNumber: String, _ nutrients: [String: Double]
        ) -> ListingSampleDish {
            ListingSampleDish(
                name: name, quantityValue: quantity, quantityUnit: unit,
                ingredients: [composition(ingredient, grams: grams, foodNumber, nutrients)])
        }

        private static func rice(grams: Double) -> Ingredient {
            composition("ご飯", grams: grams, "01088", nutrients(156, 2, 0.2, 34.6))
        }

        private static func composition(
            _ name: String, grams: Double, _ foodNumber: String, _ nutrients: [String: Double]
        ) -> Ingredient {
            Ingredient(
                name: name, quantity: grams, unit: "g", edibleGramsPerUnit: 1,
                source: .foodComposition(foodNumber: foodNumber), nutrients: nutrients)
        }

        private static func nutrients(
            _ energy: Double, _ protein: Double, _ fat: Double, _ carbohydrate: Double
        ) -> [String: Double] {
            [
                "energy_kcal": energy, "protein_g": protein, "fat_g": fat,
                "carbohydrate_g": carbohydrate,
            ]
        }
    }
#endif
