public import Foundation

// 写す元の料理の ID を、サーバーが決めた候補の順に並べたもの。名前・量・kcal はキャッシュの料理と材料から出す（#1254）
public struct UsualDishes: Hashable, Sendable {
    public let dishIds: [UUID]

    public init(dishIds: [UUID]) {
        self.dishIds = dishIds
    }
}
