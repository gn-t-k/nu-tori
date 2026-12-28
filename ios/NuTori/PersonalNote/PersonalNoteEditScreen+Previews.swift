#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: PersonalNoteEditScreen.Sample.allCases) { sample in
        NavigationStack {
            PersonalNoteEditScreen(
                subject: sample.subject, notes: sample.notes, save: { _ in }, cancel: {})
        }
    }

    extension PersonalNoteEditScreen {
        fileprivate enum Sample: CaseIterable {
            case new
            case existing
            case long
            // 直しているあいだに会話から消えていると、足すのと同じに数える
            case overTotalLength
            case mealFeedbackInterest
            case mealFeedbackInterestWhenFull

            var subject: Subject {
                switch self {
                case .new: .new
                case .existing, .overTotalLength:
                    .existing(PersonalNoteList.sample.items[0].note, delete: {})
                case .long: .existing(notes.items[0].note, delete: {})
                case .mealFeedbackInterest, .mealFeedbackInterestWhenFull: .mealFeedbackInterest
                }
            }

            var notes: PersonalNoteList {
                switch self {
                case .new, .existing, .mealFeedbackInterest: .sample
                case .long: .sampleOfLongBodies(1)
                case .overTotalLength: .sampleOfLongBodies(11)
                case .mealFeedbackInterestWhenFull:
                    .sample(bodies: (1...50).map { "覚えていること \($0)" })
                }
            }
        }
    }
#endif
