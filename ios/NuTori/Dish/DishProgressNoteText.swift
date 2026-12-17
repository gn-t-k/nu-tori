import NuToriCore
import SwiftUI

struct DishProgressNoteText: View {
    let note: DishRow.Note

    var body: some View {
        HStack(spacing: 8) {
            if note.showsSpinner {
                ProgressView()
            }
            Text(note.text)
        }
        .font(.footnote)
        .foregroundStyle(.secondary)
    }
}
