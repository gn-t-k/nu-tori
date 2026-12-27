#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: DishNutritionSheet.Sample.allCases) { sample in
        DishNutritionSheet(contents: sample.contents, save: { _ in })
    }

    extension DishNutritionSheet {
        fileprivate enum Sample: CaseIterable {
            case known
            case partlyKnown

            var contents: DishContents {
                let dishes = MealCard.sampleEstimated(.sample(on: .sampleToday, at: 12, 10))
                    .contents.dishes
                return switch self {
                case .known: dishes[0]
                case .partlyKnown: dishes[1]
                }
            }
        }
    }
#endif
