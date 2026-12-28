import NuToriAPI
import NuToriCore
import SwiftUI

struct ReplyMealCorrectionsView: View {
    let corrections: ReplyMealCorrections
    let undo: () async -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            switch corrections {
            case .corrected(let lines, let canUndo):
                VStack(alignment: .leading, spacing: 4) {
                    ForEach(Array(lines.enumerated()), id: \.offset) { _, line in
                        lineView(line)
                    }
                }
                .transition(.opacity)
                if canUndo {
                    undoButton
                        .transition(.opacity)
                }
            case .undone:
                Text("元に戻しました。")
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("meal-corrections-undone")
                    .transition(.opacity)
            }
        }
        .font(.subheadline)
        .frame(maxWidth: .infinity, alignment: .leading)
        .animation(TimelineMotion.animation, value: corrections)
    }

    @State private var isUndoing = false

    private func lineView(_ correction: MealCorrection) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            if let dishName = correction.dishNameOfIngredient {
                Text(dishName)
                    .font(.footnote)
            }
            Text(correction.text)
                .monospacedDigit()
        }
        .foregroundStyle(.secondary)
        .fixedSize(horizontal: false, vertical: true)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(correction.spokenText)
        .accessibilityIdentifier("meal-correction-line")
    }

    private var undoButton: some View {
        Button {
            isUndoing = true
            Task {
                await undo()
                isUndoing = false
            }
        } label: {
            Text("元に戻す")
                .fontWeight(.semibold)
                .frame(minHeight: 44)
                .contentShape(Rectangle())
        }
        .disabled(isUndoing)
        .accessibilityIdentifier("meal-corrections-undo")
    }
}
