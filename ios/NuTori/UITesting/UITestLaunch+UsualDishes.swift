#if DEBUG
    import Foundation
    import NuToriAPI
    import NuToriCore

    extension UITestLaunch {
        // 昨日の食事に推定できた料理を置き、その並びをいつもの料理として届ける。21 件目以降に、名前で絞ると出る料理を置く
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
                    sentAt: eatenAt, sentTimeZone: clock.timeZone(), entryMethod: .picked,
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
                            nutrients: ["energy_kcal": dish.sample.kilocalories])),
                ]
            }
            let usualDishes = SyncChange.usualDishes(
                SyncedUsualDishes(dishIds: dishes.map(\.id)))
            let records = mealRecords + dishRecords + [usualDishes]
            guard subscriptionExpired else {
                return .init(
                    records: records,
                    startedOn: TimelineDayText.startedOn(for: yesterday),
                    writePolicies: writePolicies)
            }
            let freeTrial = SyncedSubscriptionStatus.FreeTrial.available(
                lastDay: TimelineDayText.startedOn(for: yesterday))
            return .init(
                records: records + [
                    .subscriptionStatus(.regular(freeTrial: freeTrial, subscription: .none))
                ],
                startedOn: TimelineDayText.startedOn(for: yesterday),
                writePolicies: writePolicies)
        }

        // 料理を1つも記録していない場面。撮った食事が推定できると、その料理をいつもの料理として学んで届ける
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

        // 並びの順。上の 20 件のあとに、かぼちゃの煮物・BCAA ドリンクなどを置く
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
