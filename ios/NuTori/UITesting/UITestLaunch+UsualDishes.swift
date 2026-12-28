#if DEBUG
    import Foundation
    import NuToriAPI
    import NuToriCore

    extension UITestLaunch {
        func usualDishesScenario(
            writePolicies: [String: FakeSyncServer.WritePolicy] = [:],
            subscriptionExpired: Bool = false
        ) -> FakeSyncServer.Scenario {
            let yesterday = clock.today().advanced(by: -1)
            let dishes = Self.usualDishSamples.enumerated().map { index, sample in
                (sample: sample, mealIndex: index / Self.dishesPerMeal, id: UUID())
            }
            let meals = (0..<(dishes.count + Self.dishesPerMeal - 1) / Self.dishesPerMeal).map {
                index in
                let eatenAt = clock.now().addingTimeInterval(
                    -Double(24 - index) * 60 * 60)
                return SyncedMeal(
                    id: UUID(), eatenAt: eatenAt,
                    eatenUtcOffsetSeconds: clock.timeZone().secondsFromGMT(for: eatenAt),
                    sentAt: eatenAt, sentTimeZone: clock.timeZone(),
                    entryMethod: .picked(sentTextId: nil),
                    photoIds: [])
            }
            let mealRecords = meals.flatMap { meal -> [SyncChange] in
                [.meal(meal), .mealEstimationStatus(.init(mealId: meal.id, status: .estimated))]
            }
            let dishRecords = dishes.flatMap { dish -> [SyncChange] in
                let mealId = meals[dish.mealIndex].id
                return [
                    .dish(
                        SyncedDish(
                            id: dish.id, mealId: mealId, name: dish.sample.name,
                            quantity: .init(
                                value: dish.sample.quantity, unit: dish.sample.unit,
                                source: .estimated),
                            positionInMeal: 0, version: 1)),
                    .ingredient(
                        SyncedIngredient(
                            id: UUID(), dishId: dish.id, name: dish.sample.name, quantity: 100,
                            quantitySource: .estimated, unit: "g", edibleGramsPerUnit: 1,
                            positionInDish: 0, nutrientSource: .estimated,
                            nutrients: [
                                "energy_kcal": dish.sample.kilocalories,
                                "protein_g": dish.sample.kilocalories * 0.05,
                                "fat_g": dish.sample.kilocalories * 0.03,
                                "carbohydrate_g": dish.sample.kilocalories * 0.13,
                            ])),
                ]
            }
            let usualDishes = SyncChange.usualDishes(
                SyncedUsualDishes(dishIds: dishes.map(\.id)))
            let subscriptionRecords: [SyncChange] =
                subscriptionExpired
                ? [
                    .subscriptionStatus(
                        .regular(
                            freeTrial: .available(
                                lastDay: TimelineDayText.startedOn(for: yesterday)),
                            subscription: .none))
                ] : []
            return .init(
                records: mealRecords + dishRecords + [usualDishes] + subscriptionRecords,
                startedOn: TimelineDayText.startedOn(for: yesterday),
                writePolicies: writePolicies)
        }

        func usualDishesLearningScenario() -> FakeSyncServer.Scenario {
            .init(
                records: [], startedOn: TimelineDayText.startedOn(for: clock.today()),
                estimatedDishes: { mealId in
                    let dishId = UUID()
                    return [
                        .dish(
                            SyncedDish(
                                id: dishId, mealId: mealId, name: "親子丼",
                                quantity: .init(value: 1, unit: "杯", source: .estimated),
                                positionInMeal: 0, version: 1)),
                        .ingredient(
                            SyncedIngredient(
                                id: UUID(), dishId: dishId, name: "親子丼", quantity: 100,
                                quantitySource: .estimated, unit: "g", edibleGramsPerUnit: 1,
                                positionInDish: 0, nutrientSource: .estimated,
                                nutrients: ["energy_kcal": 680])),
                    ]
                },
                learnsUsualDishes: true)
        }

        private struct UsualDishSample {
            let name: String
            let quantity: Double
            let unit: String
            let kilocalories: Double
        }

        private static let dishesPerMeal = 5

        private static let usualDishSamples: [UsualDishSample] =
            [
                UsualDishSample(name: "プロテイン", quantity: 30, unit: "g", kilocalories: 120)
            ]
            + [
                "バナナ", "ギリシャヨーグルト", "ゆで卵", "納豆ご飯", "味噌汁", "サラダチキン", "オートミール",
                "鮭のおにぎり", "野菜サラダ", "冷奴", "焼き魚", "ブロッコリー", "りんご", "牛乳", "食パン",
                "カフェラテ", "ミックスナッツ", "チーズ", "鶏むね肉のソテー", "かぼちゃの煮物", "BCAA ドリンク",
                "きんぴらごぼう", "ひじきの煮物", "トマト",
            ].enumerated().map { index, name in
                UsualDishSample(
                    name: name, quantity: 1, unit: "皿", kilocalories: Double(80 + index * 10))
            }
    }
#endif
