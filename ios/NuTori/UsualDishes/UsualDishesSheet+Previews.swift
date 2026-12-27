#if DEBUG
    import Foundation
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: UsualDishesSheet.Sample.allCases) { sample in
        UsualDishesSheet(choices: sample.choices, onRecord: { _ in })
    }

    extension UsualDishesSheet {
        fileprivate enum Sample: CaseIterable {
            case few
            case many
            case chosen
            case filtered
            case filteredToNothing

            var choices: UsualDishChoices {
                switch self {
                case .few:
                    Self.choices(among: Array(UsualDishCandidate.samples.prefix(3)))
                case .many:
                    Self.choices(among: UsualDishCandidate.samples)
                case .chosen:
                    Self.choosing(UsualDishCandidate.samples.prefix(2))
                case .filtered:
                    Self.filtering(
                        Self.choosing(UsualDishCandidate.samples.prefix(1)), with: "よーぐると")
                case .filteredToNothing:
                    Self.filtering(Self.choices(among: UsualDishCandidate.samples), with: "ハンバーグ")
                }
            }

            private static func choosing(_ chosen: ArraySlice<UsualDishCandidate>)
                -> UsualDishChoices
            {
                var choices = choices(among: UsualDishCandidate.samples)
                for candidate in chosen {
                    choices.toggle(candidate)
                }
                return choices
            }

            private static func filtering(_ choices: UsualDishChoices, with text: String)
                -> UsualDishChoices
            {
                var filtered = choices
                filtered.filterText = text
                return filtered
            }

            private static func choices(among candidates: [UsualDishCandidate]) -> UsualDishChoices
            {
                UsualDishChoices(
                    candidates: candidates,
                    filter: UsualDishFilter(reading: DishNameReading.hiragana(of:)))
            }
        }
    }
#endif
