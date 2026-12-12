import Foundation

// いつもの料理のシートに並べる1行。中身は写す元の料理のキャッシュの今の値（#1254）
public struct UsualDishCandidate: Hashable, Sendable {
    // シートに出せる候補の並びでの位置（0 から）
    public let rank: Int
    public let contents: DishContents

    public var dish: Dish { contents.dish }

    // 名前・量・kcal（端末の栄養の合計の数え方）
    public var row: DishRow { contents.row }

    // 名前で絞る欄が空のあいだにシートに出す数
    public static let initiallyShownCount = 20

    // 元の料理がキャッシュに無い、推定を待っている（まだ届いていない名前の直しを含む）、材料が無い候補は出さない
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
            UsualDishCandidate(rank: $0.offset, contents: $0.element)
        }
    }
}
