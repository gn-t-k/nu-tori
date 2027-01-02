struct TwoWeekIntake {
    let days: [TwoWeekAverage.Day]
    let dishes: [DishContents]
    let ingredients: [Ingredient]
    let totals: NutrientTotals

    init(days: [TwoWeekAverage.Day]) {
        self.days = days
        let meals = days.flatMap(\.meals)
        dishes = meals.flatMap(\.contents.dishes)
        ingredients = dishes.flatMap(\.ingredients)
        totals = NutrientTotals(combining: meals.map(\.contents.totals))
    }

    func average(of nutrient: Nutrient) -> NutrientAmount {
        switch totals[nutrient] {
        case .unknown: .unknown
        case .exactly(let value): .exactly(value / Double(days.count))
        case .atLeast(let value): .atLeast(value / Double(days.count))
        }
    }

    func isKnownEnough(_ isKnown: (Ingredient) -> Bool) -> Bool {
        func kilocalories(_ ingredients: [Ingredient]) -> Double {
            ingredients.reduce(0) { $0 + ($1.amount(of: .energyKcal) ?? 0) }
        }
        let unknown = kilocalories(ingredients.filter { !isKnown($0) })
        return unknown <= kilocalories(ingredients) * Self.maximumUnknownEnergyShare
    }

    func topDishes(for nutrient: Nutrient) -> [TwoWeekAverage.TopDish] {
        Dictionary(grouping: dishes, by: \.dish.name)
            .map { name, dishes in
                (
                    name: name, count: dishes.count,
                    amount: NutrientTotals(combining: dishes.map(\.totals))[nutrient]
                )
            }
            .filter {
                NutrientBreakdown.Row.number($0.amount.value ?? 0, unit: nutrient.unit)
                    != NutrientBreakdown.Row.number(0, unit: nutrient.unit)
            }
            .sorted { ($1.amount.value ?? 0, $0.name) < ($0.amount.value ?? 0, $1.name) }
            .prefix(3)
            .map { name, count, amount in
                let text = NutrientBreakdown.Row(nutrient: nutrient, amount: amount).text
                return TwoWeekAverage.TopDish(name: name, text: "\(count)回で \(text)")
            }
    }

    var foodRows: [TwoWeekAverage.FoodRow] {
        let isKnownEnough = isKnownEnough { $0.foodGroup != nil }
        let hasUnknown = ingredients.contains { $0.foodGroup == nil }
        let suffix = hasUnknown ? " 以上" : ""
        func row(_ name: String, _ text: String) -> TwoWeekAverage.FoodRow {
            TwoWeekAverage.FoodRow(
                name: name, text: isKnownEnough ? "\(text)\(suffix)" : "不明",
                isUnknown: !isKnownEnough, isLowerBound: isKnownEnough && hasUnknown)
        }
        func gramsPerDay(_ group: String) -> String {
            let grams = ingredients.filter { $0.foodGroup == group }.reduce(0) { $0 + $1.grams }
            return "\(Int((grams / Double(days.count)).rounded())) g"
        }
        let seafoodDayCount = days.count { day in
            day.meals.flatMap(\.contents.dishes).flatMap(\.ingredients).contains {
                $0.foodGroup == Self.seafood
            }
        }
        return [
            row("野菜", gramsPerDay(Self.vegetables)),
            row("果物", gramsPerDay(Self.fruits)),
            row("魚介を食べた日", "\(days.count)日のうち \(seafoodDayCount)日"),
        ]
    }

    private static let maximumUnknownEnergyShare = 0.2

    // 食品番号の上2桁（日本食品標準成分表の食品群）
    private static let vegetables = "06"
    private static let fruits = "07"
    private static let seafood = "10"
}

extension Ingredient {
    fileprivate var foodGroup: String? {
        if case .foodComposition(let foodNumber) = nutrientSource {
            String(foodNumber.prefix(2))
        } else {
            nil
        }
    }
}
