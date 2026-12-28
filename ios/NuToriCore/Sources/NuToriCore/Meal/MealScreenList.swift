import Foundation

public struct MealScreenList: Hashable, Sendable {
    public let belowEatenAt: [RejectedMealLine]
    public let belowEstimationRetry: [RejectedMealLine]
    public let dishes: [RecordListItem<DishContents>]

    public init(card: MealCard, rejectedLines: [RejectedLine]) {
        var belowEatenAt: [RejectedMealLine] = []
        var belowEstimationRetry: [RejectedMealLine] = []
        var belowDish: [UUID: [RejectedMealLine]] = [:]
        var inList: [(position: Int, line: RejectedMealLine)] = []
        for line in RejectedMealLine.lines(of: card.meal, among: rejectedLines) {
            switch line.placement(in: card) {
            case .belowEatenAt: belowEatenAt.append(line)
            case .belowEstimationRetry: belowEstimationRetry.append(line)
            case .belowDish(let dishId): belowDish[dishId, default: []].append(line)
            case .inDishList(let position): inList.append((position, line))
            case .timeline, .belowIngredient, .inIngredientList: break
            }
        }
        self.belowEatenAt = belowEatenAt
        self.belowEstimationRetry = belowEstimationRetry
        dishes = RecordListItem.interleaving(
            card.contents.dishes.map { ($0.dish.positionInMeal, $0, belowDish[$0.dish.id] ?? []) },
            inList)
    }
}
