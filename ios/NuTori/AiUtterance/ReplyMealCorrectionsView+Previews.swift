#if DEBUG
    import NuToriAPI
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: ReplyMealCorrectionsView.Sample.allCases) { sample in
        ReplyMealCorrectionsView(corrections: sample.corrections, undo: {})
            .padding()
            .background(Color(.systemGroupedBackground))
    }

    extension ReplyMealCorrectionsView {
        fileprivate enum Sample: CaseIterable {
            case undoable
            case notUndoable
            case everyChange
            case undone

            var corrections: ReplyMealCorrections {
                switch self {
                case .undoable: .corrected([.sampleHalvedCurry], canUndo: true)
                case .notUndoable: .corrected([.sampleHalvedCurry], canUndo: false)
                case .everyChange: .corrected(MealCorrection.sampleEveryChange, canUndo: true)
                case .undone: .undone
                }
            }
        }
    }
#endif
