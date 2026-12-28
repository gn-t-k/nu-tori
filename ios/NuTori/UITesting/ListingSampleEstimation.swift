#if DEBUG
    import Foundation
    import NuToriAPI

    nonisolated enum ListingSampleEstimation {
        case waitsForCorrection
        case estimatesPhoto
        case estimatesText
        case estimatesNutritionLabel

        var estimatedDishes: @Sendable (UUID) -> [SyncChange] {
            switch self {
            case .waitsForCorrection: { _ in [] }
            case .estimatesPhoto:
                { mealId in
                    ListingSampleDish.curry.changes(mealId: mealId, position: 0) { _ in UUID() }
                }
            case .estimatesText:
                { mealId in
                    ListingSampleDish.ochazuke.changes(mealId: mealId, position: 0) { _ in UUID() }
                }
            case .estimatesNutritionLabel:
                { mealId in
                    ListingSampleDish.labeledOnigiri.changes(mealId: mealId, position: 0) { _ in
                        UUID()
                    }
                }
            }
        }

        var mealEstimation: FakeSyncServer.MealEstimation {
            switch self {
            case .waitsForCorrection: .afterEatenAtCorrected
            case .estimatesPhoto, .estimatesText, .estimatesNutritionLabel: .afterPulls(1)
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
            }
        }
    }
#endif
