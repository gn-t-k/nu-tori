import NuToriCore
import SwiftUI

// いつもの料理を選んで、推定せずに1つの食事として記録するシート（#1254 の「シート」）
struct UsualDishesSheet: View {
    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                filterField
                    .padding(.horizontal)
                    .padding(.vertical, 8)
                list
            }
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("usual-dishes-sheet")
            .navigationTitle("いつもの料理")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("キャンセル", action: dismiss.callAsFunction)
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button(recordTitle, action: record)
                        .disabled(choices.selection == nil)
                        .accessibilityIdentifier("usual-dishes-record")
                }
            }
        }
        .presentationDetents([.medium, .large], selection: $detent)
        .presentationDragIndicator(.visible)
        .interactiveDismissDisabled(choices.chosenCount > 0)
        // 絞る欄を押すとキーボードが一覧の下半分を覆うので、シートを伸ばして並びを見せる
        .onChange(of: filtering) { _, filtering in
            if filtering {
                detent = .large
            }
        }
    }

    @State private var choices: UsualDishChoices
    @State private var detent: PresentationDetent = .medium
    @FocusState private var filtering: Bool
    @Environment(\.dismiss) private var dismiss
    private let onRecord: (UsualDishSelection) -> Void

    init(choices: UsualDishChoices, onRecord: @escaping (UsualDishSelection) -> Void) {
        _choices = State(initialValue: choices)
        self.onRecord = onRecord
    }

    private var recordTitle: String {
        choices.chosenCount == 0 ? "記録" : "記録（\(choices.chosenCount)品）"
    }

    private var filterField: some View {
        TextField("名前で絞る", text: $choices.filterText)
            .font(.body)
            .focused($filtering)
            .autocorrectionDisabled()
            .submitLabel(.done)
            // DESIGN.md の Layout（余白は標準に任せる）に従わず、文字を角の丸みの内側に収める。標準の .padding()（16）では欄が高くなりすぎるため
            .padding(.horizontal, 10)
            .padding(.vertical, 7)
            .background(Color(.tertiarySystemFill), in: RoundedRectangle(cornerRadius: 10))
            .accessibilityIdentifier("usual-dishes-filter")
    }

    private var list: some View {
        List {
            ForEach(choices.shownCandidates, id: \.dish.id) { candidate in
                row(candidate)
            }
            if choices.shownCandidates.isEmpty {
                Text("名前に「\(choices.filterText.trimmingCharacters(in: .whitespaces))」を含む料理はありません")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
        }
        .listStyle(.plain)
        .scrollDismissesKeyboard(.immediately)
    }

    private func row(_ candidate: UsualDishCandidate) -> some View {
        let chosen = choices.isChosen(candidate)
        return Button {
            choices.toggle(candidate)
        } label: {
            HStack(spacing: 12) {
                // 標準の一覧で複数を選ぶときの印（編集中の List の丸）にそろえる
                Image(systemName: chosen ? "checkmark.circle.fill" : "circle")
                    .font(.title3)
                    .foregroundStyle(chosen ? Color.accentColor : Color(.tertiaryLabel))
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 2) {
                    Text(candidate.dish.name)
                    Text("\(candidate.row.quantity) ・ \(candidate.row.kilocalories)")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                        .monospacedDigit()
                }
                Spacer(minLength: 0)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(!choices.canToggle(candidate))
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(chosen ? .isSelected : [])
        .accessibilityIdentifier("usual-dish-row")
    }

    private func record() {
        guard let selection = choices.selection else { return }
        onRecord(selection)
    }
}
