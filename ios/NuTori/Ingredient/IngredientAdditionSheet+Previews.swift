#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: IngredientAdditionSheet.Sample.allCases) { sample in
        IngredientAdditionSheet(
            dish: MealCard.sampleEstimated(.sample(on: .sampleToday, at: 12, 10))
                .contents.dishes[0].dish,
            draft: sample.draft, save: { _ in })
    }

    extension IngredientAdditionSheet {
        fileprivate enum Sample: CaseIterable {
            case empty
            case estimated
            case entered
            case unreadableAmount

            var draft: IngredientAdditionDraft {
                var draft = IngredientAdditionDraft()
                switch self {
                case .empty:
                    break
                case .estimated:
                    draft.name = "ゆで卵"
                    draft.amount = "1個"
                case .entered:
                    draft.name = "レトルトカレー"
                    draft.entersNutrients = true
                    draft.typedNutrients = [.energyKcal: "180"]
                case .unreadableAmount:
                    draft.name = "ナッツ"
                    draft.amount = "ひとつかみ"
                    draft.entersNutrients = true
                }
                return draft
            }
        }
    }
#endif
