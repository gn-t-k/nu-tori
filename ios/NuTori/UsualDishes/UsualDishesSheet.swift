import NuToriCore
import SwiftUI

// いつもの料理を選んで、推定せずに1つの食事として記録するシート（#1254 の「シート」）
struct UsualDishesSheet: View {
    var body: some View {
        NavigationStack {
            list
                .searchable(
                    text: $choices.filterText, isPresented: $searching,
                    placement: .navigationBarDrawer(displayMode: .always), prompt: "名前で絞る"
                )
                .searchPresentationToolbarBehavior(.avoidHidingContent)
                .autocorrectionDisabled()
                .onGeometryChange(for: CGFloat.self, of: \.safeAreaInsets.top) { barHeight = $0 }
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
        .presentationDetents(searching ? [.large] : [fittedDetent, .large])
        .presentationDragIndicator(.visible)
        .interactiveDismissDisabled(choices.chosenCount > 0)
    }

    @State private var choices: UsualDishChoices
    @State private var searching = false
    @State private var listContentHeight: CGFloat = 300
    @State private var barHeight: CGFloat = 110
    @Environment(\.dismiss) private var dismiss
    private let onRecord: (UsualDishSelection) -> Void

    init(choices: UsualDishChoices, onRecord: @escaping (UsualDishSelection) -> Void) {
        _choices = State(initialValue: choices)
        self.onRecord = onRecord
    }

    private var fittedDetent: PresentationDetent {
        .height(listContentHeight + barHeight)
    }

    private var recordTitle: String {
        choices.chosenCount == 0 ? "記録" : "記録（\(choices.chosenCount)品）"
    }

    private var list: some View {
        List {
            ForEach(choices.shownCandidates, id: \.dish.id) { candidate in
                row(candidate)
            }
        }
        .listStyle(.plain)
        .scrollDismissesKeyboard(.immediately)
        .onScrollGeometryChange(for: CGFloat.self, of: \.contentSize.height) { _, height in
            if !searching {
                listContentHeight = height
            }
        }
        .overlay {
            if choices.shownCandidates.isEmpty {
                ContentUnavailableView.search(text: choices.trimmedFilter)
            }
        }
        .accessibilityIdentifier("usual-dishes-list")
    }

    private func row(_ candidate: UsualDishCandidate) -> some View {
        let chosen = choices.isChosen(candidate)
        return Button {
            choices.toggle(candidate)
        } label: {
            HStack {
                // DESIGN.md の Do（標準に従う）に従わず、編集中の List の選択でなく行のボタンで複数を選ぶ。印は編集中の List の丸にそろえる（#1261 のレビューで決めた）
                Image(systemName: chosen ? "checkmark.circle.fill" : "circle")
                    .font(.title3)
                    .foregroundStyle(chosen ? Color.accentColor : Color(.tertiaryLabel))
                    .accessibilityHidden(true)
                VStack(alignment: .leading) {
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
