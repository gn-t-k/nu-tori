#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: TodayIntakeButton.Sample.allCases) { sample in
        VStack {
            TodayIntakeButton(
                intake: sample.intake, opensDayList: true, showsToday: false,
                showsDetails: false, open: {})
            TodayIntakeButton(
                intake: sample.intake, opensDayList: false, showsToday: true,
                showsDetails: true, open: {})
        }
        .padding()
    }

    extension TodayIntakeButton {
        fileprivate enum Sample: CaseIterable {
            case noMeals
            case withinGuide
            case metGuide
            case overGuide
            case withoutGuide
            case allPending
            case addingWithinGuide
            case addingUpToGuide
            case addingOverGuide
            case addingWithoutGuide
            case addingWhilePending
            case kilocaloriesOnly
            case withKilocaloriesOnlyMeal
            case addingKilocaloriesOnly

            var intake: DayIntake {
                switch self {
                case .noMeals:
                    .sample(of: .noMeals, againstGuide: true, addingDishCount: 0)
                case .withinGuide:
                    .sample(of: .sample(mealCount: 2), againstGuide: true, addingDishCount: 0)
                case .metGuide:
                    .sample(of: .sample(mealCount: 3), againstGuide: true, addingDishCount: 0)
                case .overGuide:
                    .sample(of: .sample(mealCount: 4), againstGuide: true, addingDishCount: 0)
                case .withoutGuide:
                    .sample(of: .sample(mealCount: 2), againstGuide: false, addingDishCount: 0)
                case .allPending:
                    .sample(of: .allPending, againstGuide: true, addingDishCount: 0)
                case .addingWithinGuide:
                    .sample(of: .sample(mealCount: 1), againstGuide: true, addingDishCount: 1)
                case .addingUpToGuide:
                    .sample(of: .sample(mealCount: 2), againstGuide: true, addingDishCount: 1)
                case .addingOverGuide:
                    .sample(of: .sample(mealCount: 2), againstGuide: true, addingDishCount: 2)
                case .addingWithoutGuide:
                    .sample(of: .sample(mealCount: 1), againstGuide: false, addingDishCount: 1)
                case .addingWhilePending:
                    .sample(of: .allPending, againstGuide: true, addingDishCount: 1)
                case .kilocaloriesOnly:
                    .sample(of: .sampleKilocaloriesOnly, againstGuide: true, addingDishCount: 0)
                case .withKilocaloriesOnlyMeal:
                    .sample(
                        of: .sampleWithKilocaloriesOnlyMeal, againstGuide: true,
                        addingDishCount: 0)
                case .addingKilocaloriesOnly:
                    .sample(
                        of: .sampleWithKilocaloriesOnlyMeal, againstGuide: true,
                        adding: MealCard.sampleKilocaloriesOnly.contents.dishes)
                }
            }
        }
    }
#endif
