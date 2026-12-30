#if DEBUG
    import Foundation
    import NuToriCore

    extension MealCard {
        static func sampleEstimated(_ meal: Meal, recordedOnThisDevice: Bool = true) -> MealCard {
            let oyakodon = Dish(
                id: UUID(), mealId: meal.id, name: "親子丼",
                quantity: Dish.Quantity(value: 1, unit: "杯", source: .estimated),
                positionInMeal: 0, version: 1)
            let misoSoup = Dish(
                id: UUID(), mealId: meal.id, name: "味噌汁",
                quantity: Dish.Quantity(value: 1, unit: "杯", source: .estimated),
                positionInMeal: 1, version: 1)
            return MealCard(
                meal: meal,
                status: .estimated,
                recordedOnThisDevice: recordedOnThisDevice,
                dishes: [oyakodon, misoSoup],
                ingredients: [
                    sampleIngredient(
                        oyakodon, 0, "ご飯", 200, "g", .foodComposition(foodNumber: "01088"),
                        kcal: 156, protein: 2.5, fat: 0.3, carbohydrate: 37.1),
                    sampleIngredient(
                        oyakodon, 1, "鶏もも肉", 80, "g", .foodComposition(foodNumber: "11221"),
                        kcal: 190, protein: 16.6, fat: 14.2, carbohydrate: 0),
                    sampleIngredient(
                        oyakodon, 2, "卵", 1, "個", .foodComposition(foodNumber: "12004"),
                        edibleGramsPerUnit: 50, kcal: 142, protein: 12.2, fat: 10.2,
                        carbohydrate: 0.4),
                    sampleIngredient(
                        oyakodon, 3, "割り下", 30, "ml", .estimated,
                        kcal: 110, protein: 2.0, fat: 0, carbohydrate: 22),
                    sampleIngredient(
                        misoSoup, 0, "味噌汁の素", 1, "袋", .nutritionLabel(basisGrams: 18),
                        edibleGramsPerUnit: 18, kcal: 35, protein: 2.2, fat: 1.1, carbohydrate: 3.8
                    ),
                    sampleIngredient(
                        misoSoup, 1, "わかめ", 2, "g", .estimated,
                        kcal: 20, protein: nil, fat: 0.4, carbohydrate: 5.6),
                ], dishEstimationStatuses: [:], unsentDishWrites: [:])
        }

        static func sampleBlackCoffee(_ meal: Meal) -> MealCard {
            let coffee = Dish(
                id: UUID(), mealId: meal.id, name: "ブラックコーヒー",
                quantity: Dish.Quantity(value: 1, unit: "杯", source: .estimated),
                positionInMeal: 0, version: 1)
            return MealCard(
                meal: meal,
                status: .estimated,
                recordedOnThisDevice: true,
                dishes: [coffee],
                ingredients: [
                    sampleIngredient(
                        coffee, 0, "コーヒー", 150, "ml", .estimated,
                        kcal: 4, protein: 0, fat: 0, carbohydrate: 0)
                ], dishEstimationStatuses: [:], unsentDishWrites: [:])
        }

        static let sampleKilocaloriesOnly: MealCard = {
            let meal = Meal.sample(on: .sampleToday, at: 12, 10)
            let bento = Dish(
                id: UUID(), mealId: meal.id, name: "のり弁当",
                quantity: Dish.Quantity(value: 1, unit: "個", source: .corrected),
                positionInMeal: 0, version: 1)
            return MealCard(
                meal: meal,
                status: .estimated,
                recordedOnThisDevice: true,
                dishes: [bento],
                ingredients: [
                    sampleIngredient(
                        bento, 0, "のり弁当", 1, "個", .entered(basisGrams: 1),
                        kcal: 650, protein: nil, fat: nil, carbohydrate: nil)
                ], dishEstimationStatuses: [:], unsentDishWrites: [:])
        }()

        static let sampleWeeklyReviewedWeek: [MealCard] = [0, 1, 2, 4, 5].map {
            .sampleEstimated(
                .sample(on: Goal.sampleWeeklyReviewed.startedDay.advanced(by: $0), at: 12, 10))
        }

        private static func sampleIngredient(
            _ dish: Dish, _ position: Int, _ name: String, _ quantity: Double, _ unit: String,
            _ source: NutrientSource, edibleGramsPerUnit: Double = 1, kcal: Double,
            protein: Double?, fat: Double?, carbohydrate: Double?
        ) -> Ingredient {
            var nutrients: [Nutrient: Double] = [.energyKcal: kcal]
            nutrients[.proteinG] = protein
            nutrients[.fatG] = fat
            nutrients[.carbohydrateG] = carbohydrate
            return Ingredient(
                id: UUID(), dishId: dish.id, name: name, quantity: quantity,
                quantitySource: .estimated, unit: unit,
                edibleGramsPerUnit: edibleGramsPerUnit, positionInDish: position,
                nutrientSource: source, nutrients: nutrients, addedByUser: false)
        }
    }
#endif
