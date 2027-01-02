#if DEBUG
    import NuToriAPI
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: GoalEaseCard.Sample.allCases) { sample in
        ScrollView {
            GoalEaseCard(ease: .sample(sample.stage))
                .padding()
        }
        .background(Color(.systemGroupedBackground))
    }

    extension GoalEaseCard {
        fileprivate enum Sample: CaseIterable {
            case loading
            case unreachable
            case unavailable
            case losing
            case gaining
            case deciding
            case undecided

            var stage: GoalEaseFlow.Stage {
                switch self {
                case .loading: .loading
                case .unreachable: .unreachable
                case .unavailable: .unavailable(.deadlineTooClose)
                case .losing:
                    offer(.lose, current: 1850, slower: 2000).map { .choosing($0) } ?? .closed
                case .gaining:
                    offer(.gain, current: 2500, slower: 2400).map { .choosing($0) } ?? .closed
                case .deciding:
                    offer(.lose, current: 1850, slower: 2000).map { .deciding($0) } ?? .closed
                case .undecided:
                    offer(.lose, current: 1850, slower: 2000).map { .undecided($0) } ?? .closed
                }
            }

            private func offer(
                _ direction: GoalProposals.Direction, current: Int, slower: Int
            ) -> GoalEaseOffer? {
                GoalEaseOffer(
                    GoalEaseOptions(
                        startedOn: "2027-01-02",
                        currentGoal: .init(
                            direction: direction, targetWeightKilograms: 66.5,
                            deadlineOn: "2027-03-06", dailyGuide: Self.guide(current)),
                        rests: [
                            .init(
                                days: 7, resumesOn: "2027-01-09", deadlineOn: "2027-03-13",
                                dailyGuide: Self.guide(2200)),
                            .init(
                                days: 14, resumesOn: "2027-01-16", deadlineOn: "2027-03-20",
                                dailyGuide: Self.guide(2200)),
                        ],
                        slowerPace: .init(
                            targetWeightKilograms: 66.5, deadlineOn: "2027-05-09",
                            dailyGuide: Self.guide(slower))),
                    keeping: nil)
            }

            private static func guide(_ energy: Int) -> DailyGuidePlan {
                DailyGuidePlan(
                    energyKilocalories: energy, proteinGrams: 106, fatGrams: 50,
                    carbohydrateGrams: 220)
            }
        }
    }
#endif
