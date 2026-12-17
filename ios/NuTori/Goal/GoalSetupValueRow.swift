import SwiftUI

struct GoalSetupValueRow: View {
    let label: String
    let value: String

    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            Text(label)
            Spacer(minLength: 12)
            Text(value)
                .fontWeight(.semibold)
        }
        .font(.subheadline)
        .foregroundStyle(Color.primary)
        .monospacedDigit()
        .accessibilityElement(children: .combine)
    }
}
