import NuToriCore
import SwiftData
import SwiftUI

struct PersonalNotesScreenContainer: View {
    let undelivered: UndeliveredRecords
    let performEdit: (UserEdit) async -> UserEdit.Outcome
    let onClose: () -> Void

    var body: some View {
        PersonalNotesScreen(
            notes: PersonalNoteList(
                notes: cachedPersonalNotes.map { $0.personalNote() }, undelivered: undelivered),
            remembersFromConversation: AccountSettings.remembersFromConversation(
                cachedSettings.first?.accountSettings()),
            performEdit: performEdit
        )
        .toolbar {
            ToolbarItem(placement: .confirmationAction) {
                Button("完了", action: onClose)
            }
        }
    }

    @Query private var cachedSettings: [CachedAccountSettings]
    @Query private var cachedPersonalNotes: [CachedPersonalNote]
}
