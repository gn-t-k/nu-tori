public import Foundation

// 置き方は `docs/agents/sync.md` の「受け付けなかった書き込みに添える今の値」
public struct RejectedMealLine: Hashable, Sendable {
    public let meal: Meal
    public let subject: Subject

    public init(meal: Meal) {
        self.init(meal: meal, subject: .meal)
    }

    public init(meal: Meal, subject: Subject) {
        self.meal = meal
        self.subject = subject
    }

    public enum Subject: Hashable, Sendable {
        case meal
        case eatenAt(attempted: Date)
        case estimationRetry
        case addedDish(DishPlace)
        case dishName(DishPlace, attempted: String)
        case dishQuantity(DishPlace, attempted: Double, unit: String)
        case goneDish(DishPlace)
        case ingredientQuantity(IngredientPlace, attempted: Double)
        case replacedIngredient(IngredientPlace, attempted: Double)
        case goneIngredient(IngredientPlace)
        case addedIngredient(name: String, positionInDish: Int, dish: DishPlace)
        case enteredNutrition(DishPlace)
        case ingredientDeletion(IngredientPlace)
        case lastIngredientDeletion(IngredientPlace)
    }

    public struct DishPlace: Hashable, Sendable {
        public let id: UUID
        public let name: String
        public let positionInMeal: Int

        public init(id: UUID, name: String, positionInMeal: Int) {
            self.id = id
            self.name = name
            self.positionInMeal = positionInMeal
        }
    }

    public struct IngredientPlace: Hashable, Sendable {
        public let id: UUID
        public let name: String
        public let unit: String
        public let positionInDish: Int
        public let dish: DishPlace

        public init(id: UUID, name: String, unit: String, positionInDish: Int, dish: DishPlace) {
            self.id = id
            self.name = name
            self.unit = unit
            self.positionInDish = positionInDish
            self.dish = dish
        }
    }

    public var recordId: UUID {
        switch subject {
        case .meal, .eatenAt, .estimationRetry: meal.id
        case .addedDish(let dish), .dishName(let dish, _), .dishQuantity(let dish, _, _),
            .goneDish(let dish), .addedIngredient(_, _, let dish), .enteredNutrition(let dish):
            dish.id
        case .ingredientQuantity(let ingredient, _), .replacedIngredient(let ingredient, _),
            .goneIngredient(let ingredient), .ingredientDeletion(let ingredient),
            .lastIngredientDeletion(let ingredient):
            ingredient.id
        }
    }

    public var text: String {
        let mealTime = WeightAmountText.clock(meal.eatenClockTime)
        switch subject {
        case .meal:
            return "\(mealTime) の食事は、記録できませんでした。"
        case .eatenAt(let attempted):
            let clock = ClockTime(
                containing: attempted, utcOffsetSeconds: meal.eatenUtcOffsetSeconds)
            return "\(WeightAmountText.clock(clock)) に直せませんでした。"
        case .estimationRetry:
            return "少し時間をおいてもう一度お試しください。"
        case .addedDish(let dish):
            return "\(mealTime) の食事に足した\(dish.name)は、記録できませんでした。"
        case .dishName(_, let attempted):
            return "\(attempted) に直せませんでした。"
        case .dishQuantity(_, let attempted, let unit):
            return "\(Self.quantity(attempted, unit: unit))に直せませんでした。"
        case .goneDish(let dish):
            return "\(mealTime) の食事の \(dish.name) は、記録できませんでした。"
        case .ingredientQuantity(let ingredient, let attempted):
            return "\(Self.quantity(attempted, unit: ingredient.unit))に直せませんでした。"
        case .replacedIngredient(let ingredient, let attempted):
            return
                "\(ingredient.name) \(Self.quantity(attempted, unit: ingredient.unit))に直せませんでした。"
        case .goneIngredient(let ingredient):
            return
                "\(mealTime) の食事の \(ingredient.dish.name) の \(ingredient.name) は、記録できませんでした。"
        case .addedIngredient(let name, _, _):
            return "「\(name)」を足せませんでした。"
        case .enteredNutrition:
            return "栄養を直せませんでした。"
        case .ingredientDeletion(let ingredient):
            return "「\(ingredient.name)」を削除できませんでした。"
        case .lastIngredientDeletion(let ingredient):
            return "「\(ingredient.name)」は最後の材料なので、削除できませんでした。"
        }
    }

    public func placement(in card: MealCard?) -> Placement {
        guard let card else {
            return subject == .estimationRetry ? .belowEstimationRetry : .timeline
        }
        let dishes = card.contents.dishes
        func dishPlacement(_ dish: DishPlace) -> Placement {
            dishes.contains { $0.dish.id == dish.id }
                ? .belowDish(dish.id) : .inDishList(positionInMeal: dish.positionInMeal)
        }
        func ingredientListPlacement(position: Int, dish: DishPlace) -> Placement {
            guard let contents = dishes.first(where: { $0.dish.id == dish.id }) else {
                return .inDishList(positionInMeal: dish.positionInMeal)
            }
            guard contents.showsIngredientsAndNutrients, !contents.ingredients.isEmpty else {
                return .belowDish(dish.id)
            }
            return .inIngredientList(dishId: dish.id, positionInDish: position)
        }
        switch subject {
        case .meal:
            return .timeline
        case .eatenAt:
            return .belowEatenAt
        case .estimationRetry:
            return .belowEstimationRetry
        case .addedDish(let dish), .goneDish(let dish):
            return .inDishList(positionInMeal: dish.positionInMeal)
        case .dishName(let dish, _), .dishQuantity(let dish, _, _), .enteredNutrition(let dish):
            return dishPlacement(dish)
        case .ingredientQuantity(let ingredient, _), .ingredientDeletion(let ingredient),
            .lastIngredientDeletion(let ingredient):
            let contents = dishes.first { $0.dish.id == ingredient.dish.id }
            if contents?.ingredients.contains(where: { $0.id == ingredient.id }) == true,
                contents?.showsIngredientsAndNutrients == true
            {
                return .belowIngredient(ingredient.id)
            }
            return ingredientListPlacement(
                position: ingredient.positionInDish, dish: ingredient.dish)
        case .replacedIngredient(let ingredient, _), .goneIngredient(let ingredient):
            return ingredientListPlacement(
                position: ingredient.positionInDish, dish: ingredient.dish)
        case .addedIngredient(_, let position, let dish):
            return ingredientListPlacement(position: position, dish: dish)
        }
    }

    public enum Placement: Hashable, Sendable {
        case timeline
        case belowEatenAt
        case belowEstimationRetry
        case belowDish(UUID)
        case inDishList(positionInMeal: Int)
        case belowIngredient(UUID)
        case inIngredientList(dishId: UUID, positionInDish: Int)
    }

    static func lines(of meal: Meal, among rejectedLines: [RejectedLine]) -> [RejectedMealLine] {
        rejectedLines.compactMap(\.mealLine).filter { $0.meal.id == meal.id }
    }

    private static func quantity(_ value: Double, unit: String) -> String {
        let text = NutritionText.quantity(value, unit: unit)
        let endsWithLatinUnit = unit.last.map { $0.isASCII || $0 == "µ" } ?? false
        return endsWithLatinUnit ? "\(text) " : text
    }
}
