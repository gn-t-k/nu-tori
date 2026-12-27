import Foundation

// いつもの料理のシートに並べる1行。中身は写す元の料理のキャッシュの今の値（#1254）
public struct UsualDishCandidate: Hashable, Sendable {
    public let positionAmongCandidates: Int
    public let contents: DishContents

    public var dish: Dish { contents.dish }

    public var row: DishRow { contents.row }

    public static let initiallyShownCount = 20

    func isSameUsualDish(as other: UsualDishCandidate) -> Bool {
        dish.name == other.dish.name
    }

    public static func candidates(of usualDishes: UsualDishes?, among cards: [MealCard])
        -> [UsualDishCandidate]
    {
        guard let usualDishes else { return [] }
        let shownDishes = Dictionary(
            cards.filter { !$0.state.awaitsPhotoEstimation }
                .flatMap(\.contents.dishes)
                .filter { $0.progress == .settled && !$0.ingredients.isEmpty }
                .map { ($0.dish.id, $0) },
            uniquingKeysWith: { first, _ in first })
        return usualDishes.dishIds.compactMap { shownDishes[$0] }.enumerated().map {
            UsualDishCandidate(positionAmongCandidates: $0.offset, contents: $0.element)
        }
    }
}
