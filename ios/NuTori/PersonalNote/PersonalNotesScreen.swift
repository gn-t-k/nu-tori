import NuToriCore
import SwiftUI

struct PersonalNotesScreen: View {
    let notes: PersonalNoteList
    let remembering: RememberingSetting
    let missingMealQuestions: [MissingMealQuestion]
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
                .disabled(notes.exceededLimitForAdding != nil)
                .accessibilityIdentifier("personal-note-add")
            } header: {
                Text("覚えていること")
            } footer: {
                Text(listFooter)
            }
            Section {
                Toggle(
                    "会話から覚える",
                    isOn: shown(
                        \.remembersFromConversation, requested: requestedFromConversation,
                        edit: UserEdit.setRemembersFromConversation)
                )
                if shownRemembering.remembersFromConversation {
                    Toggle(
                        isOn: shown(
                            \.remembersHealthConditions, requested: requestedHealthConditions,
                            edit: UserEdit.setRemembersHealthConditions)
                    ) {
                        Text("病名や薬なども覚える")
                        Text("覚える前に、毎回確認します")
                    }
                    .accessibilityIdentifier("personal-note-remembers-health-conditions")
                }
            } footer: {
                Text(rememberingFooter)
            }
            if !missingMealQuestions.isEmpty {
                Section {
                    ForEach(MissingMealQuestion.inMealOrder(missingMealQuestions), id: \.id) {
                        missingMealPicker($0)
                    }
                } header: {
                    Text("記録が無い日の数え方")
                } footer: {
                    Text("1日の目安の計算に使います。変えると、次の月曜の見直しから使います。")
                }
            }
        }
        .animation(.default, value: shownRemembering.remembersFromConversation)
        .navigationTitle(Self.title)
        .navigationBarTitleDisplayMode(.inline)
        .sheet(item: $editing) { target in
            NavigationStack {
                PersonalNoteEditScreen(
                    subject: subject(of: target),
                    notes: notes,
                    save: { body in
                        editing = nil
                        Task { await commit(target.saving(body)) }
                    },
                    cancel: { editing = nil }
                )
            }
        }
        .haptic(writeHaptic)
    }

    static let title = "あなたについて覚えること"

    private enum EditTarget: Identifiable {
        case new
        case existing(PersonalNote)

        var id: String {
            switch self {
            case .new: "new"
            case .existing(let note): note.id.uuidString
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
    @State private var requestedFromConversation = RequestedValue<Bool>()
    @State private var requestedHealthConditions = RequestedValue<Bool>()
    @State private var writeHaptic = HapticPulse()

    private var listFooter: String {
        if notes.items.isEmpty {
            return "食べられないもの、いつもの作り方、アドバイスしてほしいことなどを書いておくと、次からの提案に生かします。"
        }
        return notes.exceededLimitForAdding?.reason ?? "次からの提案に生かします。"
    }

    private var rememberingFooter: String {
        if shownRemembering.remembersFromConversation {
            return "会話に出た好みや事情、アドバイスの希望を覚えます。「病名や薬など」は、病名・薬・妊娠・授乳のことです。オフにしても、一覧にあるものは提案に生かします。"
        }
        return "会話からは何も覚えません。一覧にあるものは提案に生かします。"
    }

    private var shownRemembering: RememberingSetting {
        var shown = remembering
        if let requested = requestedFromConversation.latest {
            shown.remembersFromConversation = requested
        }
        if let requested = requestedHealthConditions.latest {
            shown.remembersHealthConditions = requested
        }
        return shown
    }

    private func shown(
        _ setting: KeyPath<RememberingSetting, Bool>,
        requested: RequestedValue<Bool>,
        edit: @escaping (Bool) -> UserEdit
    ) -> Binding<Bool> {
        Binding(
            get: { shownRemembering[keyPath: setting] },
            set: { requested.request($0) { await commit(edit($0)) } }
        )
    }

    private func missingMealPicker(_ question: MissingMealQuestion) -> some View {
        Picker(
            question.slot.name,
            selection: Binding(
                get: { question.answer },
                set: { answer in
                    Task { await commit(.answerMissingMealQuestion(question, answer)) }
                }
            )
        ) {
            Text("選んでいない").tag(MissingMealQuestion.Answer?.none)
            ForEach(MissingMealQuestion.Answer.allCases, id: \.self) { answer in
                Text(answer.label).tag(MissingMealQuestion.Answer?.some(answer))
            }
        }
        .accessibilityIdentifier("missing-meal-answer-\(question.slot.rawValue)")
    }

    private func subject(of target: EditTarget) -> PersonalNoteEditScreen.Subject {
        switch target {
        case .new:
            .new
        case .existing(let note):
            .existing(
                note,
                delete: {
                    editing = nil
                    Task { await commit(.deletePersonalNote(note)) }
                })
        }
    }

    private func row(_ item: PersonalNoteList.Item) -> some View {
        Button {
            editing = .existing(item.note)
        } label: {
            HStack {
                Text(item.note.body)
                    .multilineTextAlignment(.leading)
                    .lineLimit(3)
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
