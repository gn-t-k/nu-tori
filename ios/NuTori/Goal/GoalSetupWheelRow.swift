import SwiftUI

struct GoalSetupWheelRow: View {
    let label: String
    let value: String?
    let identifier: String
    let open: () -> Void

    var body: some View {
        Button(action: open) {
            GoalSetupLabeledRow(label) {
                Text(shownValue)
                    .foregroundStyle(Color.accentColor)
                    .monospacedDigit()
            }
            .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
        .accessibilityValue(shownValue)
        .accessibilityIdentifier(identifier)
    }

    private var shownValue: String {
        value ?? "入力する"
    }
}
