#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: PersonalNoteEditScreen.Sample.allCases) { sample in
        NavigationStack {
            PersonalNoteEditScreen(
                note: sample.note, save: { _ in }, delete: { _ in }, cancel: {})
        }
    }

    extension PersonalNoteEditScreen {
        fileprivate enum Sample: CaseIterable {
            case new
            case existing

            var note: PersonalNote? {
                switch self {
                case .new: nil
                case .existing: PersonalNoteList.sample.items.first?.note
                }
            }
        }
    }
#endif
