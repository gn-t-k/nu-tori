import NuToriCore
import SwiftUI

struct PersonalNoteEditScreen: View {
    let note: PersonalNote?
    let save: (String) -> Void
    let delete: (PersonalNote) -> Void
    let cancel: () -> Void

    var body: some View {
        List {
            Section {
                TextField("例：えびは食べられない", text: $typedBody, axis: .vertical)
                    .focused($isFocused)
                    .accessibilityIdentifier("personal-note-body")
                    .onChange(of: typedBody) { _, typed in
                        let limited = PersonalNote.bodyFieldText(typed: typed)
                        if limited != typed {
                            typedBody = limited
                        }
                    }
            }
            if let note {
                Section {
                    Button("「\(note.body)」を削除", role: .destructive) {
                        delete(note)
                    }
                    .accessibilityIdentifier("personal-note-delete")
                }
            }
        }
        .navigationTitle("覚えていること")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("キャンセル", action: cancel)
            }
            ToolbarItem(placement: .confirmationAction) {
                Button("保存") {
                    save(typedBody)
                }
                .disabled(PersonalNote.acceptedBody(typed: typedBody) == nil)
            }
        }
        .onAppear { isFocused = true }
    }

    init(
        note: PersonalNote?,
        save: @escaping (String) -> Void,
        delete: @escaping (PersonalNote) -> Void,
        cancel: @escaping () -> Void
    ) {
        self.note = note
        self.save = save
        self.delete = delete
        self.cancel = cancel
        _typedBody = State(initialValue: note?.body ?? "")
    }

    @State private var typedBody: String
    @FocusState private var isFocused: Bool
}
