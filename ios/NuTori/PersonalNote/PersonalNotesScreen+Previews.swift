#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: PersonalNotesScreen.Sample.allCases) { sample in
        NavigationStack {
            PersonalNotesScreen(
                notes: sample.notes,
                remembering: sample.remembering,
                missingMealQuestions: sample.missingMealQuestions,
                performEdit: { _ in .written(recordCount: 1) })
        }
    }

    extension PersonalNotesScreen {
        fileprivate enum Sample: CaseIterable {
            case some
            case undelivered
            case none
            case long
            case full
            case notRememberingHealthConditions
            case notRemembering
            case missingMealAsked

            var missingMealQuestions: [MissingMealQuestion] {
                self == .missingMealAsked ? MissingMealQuestion.samples : []
            }

            var remembering: RememberingSetting {
                RememberingSetting(
                    remembersFromConversation: self != .notRemembering,
                    remembersHealthConditions: self != .notRememberingHealthConditions)
            }

            var notes: PersonalNoteList {
                switch self {
                case .some, .notRememberingHealthConditions, .notRemembering, .missingMealAsked:
                    .sample
                case .undelivered: .sample(bodies: ["えびは食べられない", "お酒は週末だけ飲む"], undeliveredCount: 1)
                case .none: .empty
                case .long: .sampleOfLongBodies(3)
                case .full: .sample(bodies: (1...50).map { "覚えていること \($0)" })
                }
            }
        }
    }
#endif
