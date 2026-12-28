import NuToriCore
import SwiftData
import SwiftUI

struct PersonalNoteEditScreenContainer: View {
    let subject: PersonalNoteEditScreen.Subject
    let save: (String) -> Void
    let cancel: () -> Void

    var body: some View {
        PersonalNoteEditScreen(
            subject: subject,
            notes: PersonalNoteList(
                notes: cachedPersonalNotes.map { $0.personalNote() }, undelivered: .none),
            save: save,
            cancel: cancel
        )
    }

    @Query private var cachedPersonalNotes: [CachedPersonalNote]
}
