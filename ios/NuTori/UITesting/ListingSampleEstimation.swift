#if DEBUG
    import Foundation
    import NuToriAPI

    nonisolated enum ListingSampleEstimation {
        case waitsForCorrection
        case estimatesPhoto
        case estimatesNutritionLabel
        case estimatesText
        case advisesAtShop

        var estimatedDishes: @Sendable (UUID) -> [SyncChange] {
            switch self {
            case .waitsForCorrection, .advisesAtShop: { _ in [] }
            case .estimatesPhoto:
                { mealId in
                    ListingSampleDish.curry.changes(mealId: mealId, position: 0) { _ in UUID() }
                }
            case .estimatesNutritionLabel:
                { mealId in
                    ListingSampleDish.granolaBar.changes(mealId: mealId, position: 0) { _ in UUID()
                    }
                }
            case .estimatesText:
                { mealId in
                    ListingSampleDish.ochazuke.changes(mealId: mealId, position: 0) { _ in UUID() }
                }
            }
        }

        var mealEstimation: FakeSyncServer.MealEstimation {
            switch self {
            case .waitsForCorrection: .afterEatenAtCorrected
            case .estimatesPhoto, .estimatesNutritionLabel, .estimatesText, .advisesAtShop:
                .afterPulls(1)
            }
        }

        var answerSentText: @Sendable (String) -> FakeSyncServer.SentTextAnswer? {
            switch self {
            case .waitsForCorrection, .estimatesPhoto, .estimatesNutritionLabel: { _ in nil }
            case .estimatesText:
                { body in
                    let forgottenMealText = "朝はお茶漬けを食べた"
                    return body == forgottenMealText
                        ? .meal(replyAsConversation: "お茶漬けの話ですね。") : nil
                }
            case .advisesAtShop:
                // 店の登録と見本の記録で試した本物の返事（#1528）を縮めた文。店の名前は、掲載の画像に他社の商標を載せないように伏せる
                { body in
                    body == "〇〇バーガーに来たんだけど、何がおすすめ？"
                        ? .reply(
                            """
                            朝ごはんなら、次の2つが合いそうです。
                            - **テリヤキチキンバーガー**（1個、303 kcal）: 脂質は10.3 gと軽めで、たんぱく質も20.1 gとれます。
                            - **ロースカツバーガー**（1個、410 kcal）: しっかり食べたい朝向きです。脂質は16.3 gで収まります。
                            """) : nil
                }
            }
        }
    }
#endif
