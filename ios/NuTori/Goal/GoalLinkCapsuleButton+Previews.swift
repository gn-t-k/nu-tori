#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: GoalLinkCapsuleButton.Sample.allCases) { sample in
        if let capsule = sample.capsule {
            GoalLinkCapsuleButton(capsule: capsule, open: {})
                .padding()
        }
    }

    extension GoalLinkCapsuleButton {
        fileprivate enum Sample: CaseIterable {
            case losing
            case maintaining
            case achieved

            var capsule: GoalLinkCapsule? {
                let losing = Goal.sampleLosing(
                    startedOn: CalendarDay.sampleToday.advanced(by: -10))
                let status: GoalStatus =
                    switch self {
                    case .losing: .inProgress(losing)
                    case .maintaining: .inProgress(.sampleMaintaining(startedOn: .sampleToday))
                    case .achieved: .achievedBeforeDeadline(losing)
                    }
                return GoalLinkCapsule(
                    status: status, today: .sampleToday,
                    weightTrend: WeightTrend(days: [.init(day: .sampleToday, kilograms: 71.2)]))
            }
        }
    }
#endif
