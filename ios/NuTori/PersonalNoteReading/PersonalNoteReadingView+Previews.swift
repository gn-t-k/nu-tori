#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: PersonalNoteReadingView.Sample.allCases) { sample in
        PersonalNoteReadingView(
            reading: PersonalNoteReadingItem(
                sentTextId: UUID(),
                lines: sample.contents.map { .init(changeId: UUID(), content: $0) }),
            answer: { _, _ in }, undo: { _ in }, openPersonalNotes: {}
        )
        .padding()
        .background(Color(.systemGroupedBackground))
    }

    extension PersonalNoteReadingView {
        fileprivate enum Sample: CaseIterable {
            case remembered
            case replaced
            case removed
            case question
            case declined
            case undone
            case several

            var contents: [PersonalNoteReadingItem.Line.Content] {
                switch self {
                case .remembered: [.remembered("えびは食べられない")]
                case .replaced: [.replaced(from: "コーヒーは朝だけ", to: "コーヒーは飲まない")]
                case .removed: [.removed("えびは食べられない")]
                case .question: [.question("痛風がある")]
                case .declined: [.declined]
                case .undone: [.undone]
                case .several: [.question("腎臓の病気がある"), .remembered("生野菜を控えている")]
                }
            }
        }
    }
#endif
