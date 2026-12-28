import NuToriCore
import SwiftUI

struct PersonalNoteEditScreen: View {
    let subject: Subject
    let notes: PersonalNoteList
    let save: (String) -> Void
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
            } footer: {
                if let exceededLimit {
                    Text(exceededLimit.reason)
                        .accessibilityIdentifier("personal-note-exceeded-limit")
                }
            }
            if case .existing(_, let delete) = subject {
                Section {
                    Button("この項目を削除", role: .destructive, action: delete)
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
                .disabled(
                    PersonalNote.acceptedBody(typed: typedBody) == nil || exceededLimit != nil)
            }
        }
        .onAppear { isFocused = true }
    }

    init(
        subject: Subject,
        notes: PersonalNoteList,
        save: @escaping (String) -> Void,
        cancel: @escaping () -> Void
    ) {
        self.subject = subject
        self.notes = notes
        self.save = save
        self.cancel = cancel
        _typedBody = State(initialValue: subject.note?.body ?? "")
    }

    enum Subject {
        case new
        case existing(PersonalNote, delete: () -> Void)

        fileprivate var note: PersonalNote? {
            switch self {
            case .existing(let note, delete: _): note
            case .new: nil
            }
        }
    }

    @State private var typedBody: String
    @FocusState private var isFocused: Bool

    private var exceededLimit: PersonalNoteLimit? {
        notes.exceededLimit(saving: typedBody, over: subject.note)
    }
}
