#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: PersonalNoteReadingView.Sample.allCases) { sample in
        PersonalNoteReadingView(
            reading: PersonalNoteReadingItem(
                sentTextId: UUID(),
                lines: sample.contents.map { .init(changeId: UUID(), content: $0) },
                introducesRemembering: sample.introducesRemembering),
            answer: { _, _ in }, undo: { _ in }, openPersonalNotes: {}
        )
        .padding()
        .background(Color(.systemGroupedBackground))
    }

    extension PersonalNoteReadingView {
        fileprivate enum Sample: CaseIterable {
            case firstRemembered
            case firstQuestion
            case remembered
            case replaced
            case removed
            case question
            case declined
            case declinedThenRemembersAgain
            case undone
            case several

            var introducesRemembering: Bool {
                switch self {
                case .firstRemembered, .firstQuestion: true
                case .remembered, .replaced, .removed, .question, .declined,
                    .declinedThenRemembersAgain, .undone, .several:
                    false
                }
            }

            var contents: [PersonalNoteReadingItem.Line.Content] {
                switch self {
                case .firstRemembered, .remembered: [.remembered("えびは食べられない")]
                case .replaced: [.replaced(from: "コーヒーは朝だけ", to: "コーヒーは飲まない")]
                case .removed: [.removed("えびは食べられない")]
                case .firstQuestion, .question: [.question("痛風がある")]
                case .declined: [.declined(remembersOnlyPreferences: true)]
                case .declinedThenRemembersAgain:
                    [.declined(remembersOnlyPreferences: false)]
                case .undone: [.undone]
                case .several: [.question("腎臓の病気がある"), .remembered("生野菜を控えている")]
                }
            }
        }
    }
#endif
