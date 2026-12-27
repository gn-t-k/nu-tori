import NuToriCore
import SwiftUI

struct PersonalNotesScreen: View {
    let notes: PersonalNoteList
    let remembersFromConversation: Bool
    let performEdit: (UserEdit) async -> UserEdit.Outcome

    var body: some View {
        List {
            Section {
                ForEach(notes.items, id: \.note.id) { item in
                    row(item)
                }
                Button {
                    editing = .new
                } label: {
                    Label("追加", systemImage: "plus")
                }
                .disabled(!notes.canAdd)
                .accessibilityIdentifier("personal-note-add")
            } footer: {
                Text(listFooter)
            }
            Section {
                Toggle("会話から覚える", isOn: shownRemembersFromConversation)
                    .disabled(requestedRemembersFromConversation != nil)
            } footer: {
                Text("会話に出た好みや事情を覚えます。オフにしても、一覧にあるものは提案に生かします。")
            }
        }
        .navigationTitle("覚えていること")
        .navigationBarTitleDisplayMode(.inline)
        .sheet(item: $editing) { target in
            NavigationStack {
                PersonalNoteEditScreen(
                    note: target.note,
                    save: { body in
                        editing = nil
                        Task { await commit(target.saving(body)) }
                    },
                    delete: { note in
                        editing = nil
                        Task { await commit(.deletePersonalNote(note)) }
                    },
                    cancel: { editing = nil }
                )
            }
        }
        .haptic(writeHaptic)
    }

    private enum EditTarget: Identifiable {
        case new
        case existing(PersonalNote)

        var id: String {
            switch self {
            case .new: "new"
            case .existing(let note): note.id.uuidString
            }
        }

        var note: PersonalNote? {
            switch self {
            case .new: nil
            case .existing(let note): note
            }
        }

        func saving(_ body: String) -> UserEdit {
            switch self {
            case .new: .addPersonalNote(body)
            case .existing(let note): .rewritePersonalNote(note, to: body)
            }
        }
    }

    @State private var editing: EditTarget?
    @State private var requestedRemembersFromConversation: Bool?
    @State private var writeHaptic = HapticPulse()

    private var listFooter: String {
        if notes.items.isEmpty {
            return "食べられないものや、いつもの作り方などを書いておくと、次からの提案に生かします。"
        }
        if notes.canAdd {
            return "次からの提案に生かします。"
        }
        return "上限の \(PersonalNote.countLimit) 件です。使わないものを削除すると足せます。"
    }

    private var shownRemembersFromConversation: Binding<Bool> {
        Binding(
            get: { requestedRemembersFromConversation ?? remembersFromConversation },
            set: { requested in
                requestedRemembersFromConversation = requested
                Task {
                    await commit(.setRemembersFromConversation(requested))
                    requestedRemembersFromConversation = nil
                }
            }
        )
    }

    private func row(_ item: PersonalNoteList.Item) -> some View {
        Button {
            editing = .existing(item.note)
        } label: {
            HStack {
                Text(item.note.body)
                    .multilineTextAlignment(.leading)
                Spacer(minLength: 0)
                Image(systemName: "chevron.right")
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(.tertiary)
            }
        }
        .foregroundStyle(.primary)
        .undeliveredRecord(item.isUndelivered)
        .accessibilityIdentifier("personal-note")
        .swipeActions(edge: .trailing) {
            Button("削除", role: .destructive) {
                Task { await commit(.deletePersonalNote(item.note)) }
            }
        }
    }

    private func commit(_ edit: UserEdit) async {
        let outcome = await performEdit(edit)
        if let moment = HapticMoment(edit, outcome: outcome) {
            writeHaptic.fire(moment)
        }
    }
}
