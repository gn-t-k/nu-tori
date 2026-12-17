#if DEBUG
    import Foundation

    extension FakeSyncServer {
        // サーバーの学び方（#1254 の「いつもの料理の決め方」）を、UI テストで入口が開くのに足りるだけまねる。28 日の範囲と 100 件の上限は持たない
        static func learnedUsualDishes(from changes: [SyncChange]) -> SyncChange {
            var meals: [UUID: SyncedMeal] = [:]
            var estimatedMealIds: Set<UUID> = []
            var dishes: [SyncedDish] = []
            var unsettledDishIds: Set<UUID> = []
            var dishIdsWithIngredients: Set<UUID> = []
            for change in changes {
                switch change {
                case .meal(let meal):
                    meals[meal.id] = meal
                case .mealEstimationStatus(let status) where status.status == .estimated:
                    estimatedMealIds.insert(status.mealId)
                case .dish(let dish):
                    dishes.append(dish)
                case .dishEstimationStatus(let status) where status.status != .estimated:
                    unsettledDishIds.insert(status.dishId)
                case .ingredient(let ingredient):
                    dishIdsWithIngredients.insert(ingredient.dishId)
                // swiftlint:disable:next no_default_in_switch - 学ぶのに使わない種類が多く、並べても読みにくくなるだけ
                default:
                    continue
                }
            }
            let learned = dishes.compactMap { dish -> (dish: SyncedDish, meal: SyncedMeal)? in
                guard let meal = meals[dish.mealId], estimatedMealIds.contains(meal.id),
                    !unsettledDishIds.contains(dish.id), dishIdsWithIngredients.contains(dish.id)
                else { return nil }
                return (dish, meal)
            }
            let byName = Dictionary(grouping: learned) {
                $0.dish.name.trimmingCharacters(in: .whitespaces)
            }
            let ranked = byName.values.compactMap { sameName in
                sameName.max {
                    ($0.meal.eatenAt, $0.meal.sentAt) < ($1.meal.eatenAt, $1.meal.sentAt)
                }
                .map { (newest: $0, count: sameName.count) }
            }
            .sorted {
                $0.count != $1.count
                    ? $0.count > $1.count : $0.newest.meal.eatenAt > $1.newest.meal.eatenAt
            }
            guard !ranked.isEmpty else { return .usualDishesAbsence }
            return .usualDishes(SyncedUsualDishes(dishIds: ranked.map(\.newest.dish.id)))
        }
    }
#endif
