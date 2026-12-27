import NuToriCore
import SwiftUI

struct PersonalNoteReadingView: View {
    let reading: PersonalNoteReadingItem
    let answer: (_ changeId: UUID, _ remembers: Bool) -> Void
    let undo: (_ changeId: UUID) -> Void
    let openPersonalNotes: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            ForEach(reading.lines) { line in
                lineView(line)
                    .transition(.opacity)
            }
            if reading.introducesRemembering {
                Text(
                    "話してくれた好みや事情を覚えて、次からの提案に生かします。アカウントの「\(PersonalNotesScreen.title)」で、いつでもオフにできます。"
                )
                .font(.footnote)
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("personal-note-reading-introduction")
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder private func lineView(_ line: PersonalNoteReadingItem.Line) -> some View {
        switch line.content {
        case .remembered(let body):
            remembered(body)
        case .replaced(let previousBody, let body):
            told("「\(previousBody)」を「\(body)」に書き換えました。") {
                undoButton(line.changeId)
            }
        case .removed(let previousBody):
            told("「\(previousBody)」を消しました。") {
                undoButton(line.changeId)
            }
        case .question(let body):
            question(body, changeId: line.changeId)
        case .declined(let remembersOnlyPreferences):
            told(
                remembersOnlyPreferences
                    ? "覚えません。病名や薬などは、これから聞きません。好みは今までどおり覚えます。" : "覚えません。"
            ) {
                actionButton("設定を開く", action: openPersonalNotes)
                    .accessibilityIdentifier("personal-note-reading-open-notes")
            }
        case .undone:
            told("元に戻しました。") {}
        }
    }

    private func remembered(_ body: String) -> some View {
        Button(action: openPersonalNotes) {
            HStack(spacing: 6) {
                Text("覚えました：\(body)")
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                Image(systemName: "chevron.right")
                    .font(.caption.weight(.semibold))
            }
            .font(.subheadline)
            .frame(minHeight: 44)
            .contentShape(Rectangle())
        }
        .accessibilityIdentifier("personal-note-reading-remembered")
    }

    private func told(_ text: String, @ViewBuilder action: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(text)
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("personal-note-reading-told")
            action()
        }
        .font(.subheadline)
    }

    private func undoButton(_ changeId: UUID) -> some View {
        actionButton("元に戻す") { undo(changeId) }
            .accessibilityIdentifier("personal-note-reading-undo")
    }

    private func actionButton(_ title: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .fontWeight(.semibold)
                .frame(minHeight: 44)
                .contentShape(Rectangle())
        }
    }

    private func question(_ body: String, changeId: UUID) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
                Text("「\(body)」と覚えておきますか？")
                    .font(.subheadline)
                if !reading.introducesRemembering {
                    Text("次からの提案に生かします。")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
            }
            .fixedSize(horizontal: false, vertical: true)
            HStack(spacing: 12) {
                answerButton("覚えない", changeId: changeId, remembers: false)
                answerButton("覚える", changeId: changeId, remembers: true)
            }
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("personal-note-reading-question")
    }

    private func answerButton(_ title: String, changeId: UUID, remembers: Bool) -> some View {
        Button {
            answer(changeId, remembers)
        } label: {
            Text(title)
                .frame(maxWidth: .infinity)
        }
        .buttonStyle(.bordered)
        .controlSize(.large)
        .accessibilityIdentifier(
            remembers ? "personal-note-reading-remember" : "personal-note-reading-decline")
    }
}
