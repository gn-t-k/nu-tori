public import Foundation

// 種類をまたぐ届く順は約束されない（`docs/agents/sync.md` の「種類をまたぐ届く順」）ので、親が届くまで並べない
public struct TimelineRecords: Sendable {
    public init(
        meals: [Meal],
        mealEstimationStatuses: [MealEstimationStatusSyncing.Status],
        dishes: [Dish],
        dishEstimationStatuses: [DishEstimationStatusSyncing.Status],
        ingredients: [Ingredient],
        sentTexts: [SentText],
        sentTextStatuses: [SentTextStatusSyncing.Status],
        replies: [AiUtterance]
    ) {
        self.meals = meals
        self.mealEstimationStatuses = mealEstimationStatuses.statusesByParentId()
        self.dishes = dishes
        self.dishEstimationStatuses = dishEstimationStatuses.statusesByParentId()
        self.ingredients = ingredients
        self.sentTexts = sentTexts
        self.sentTextStatuses = sentTextStatuses.statusesByParentId()
        self.replies = replies
    }

    public func mealCards(
        recordedOnThisDevice: Set<UUID>, unsentDishWrites: [UUID: UnsentDishWrite]
    ) -> [MealCard] {
        let dishesByMeal = Dictionary(grouping: dishes, by: \.mealId)
        let ingredientsByDish = Dictionary(grouping: ingredients, by: \.dishId)
        return meals.map { meal in
            let mealDishes = dishesByMeal[meal.id] ?? []
            return MealCard(
                meal: meal,
                status: mealEstimationStatuses[meal.id],
                recordedOnThisDevice: recordedOnThisDevice.contains(meal.id),
                dishes: mealDishes,
                ingredients: mealDishes.flatMap { ingredientsByDish[$0.id] ?? [] },
                dishEstimationStatuses: dishEstimationStatuses,
                unsentDishWrites: unsentDishWrites
            )
        }
    }

    public func conversation(streams: [UUID: ReplyStream]) -> Timeline.Conversation {
        Timeline.Conversation(
            sentTexts: sentTexts, statuses: sentTextStatuses, replies: replies, streams: streams)
    }

    private let meals: [Meal]
    private let mealEstimationStatuses: [UUID: MealEstimationStatus]
    private let dishes: [Dish]
    private let dishEstimationStatuses: [UUID: DishEstimationStatus]
    private let ingredients: [Ingredient]
    private let sentTexts: [SentText]
    private let sentTextStatuses: [UUID: SentTextStatus]
    private let replies: [AiUtterance]
}
