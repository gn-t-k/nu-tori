import SwiftUI

struct GoalSetupWheel<Choices: View>: View {
    let label: String
    @Binding var selection: Int
    let identifier: String
    @ViewBuilder let choices: () -> Choices

    init(
        _ label: String, selection: Binding<Int>, identifier: String,
        @ViewBuilder choices: @escaping () -> Choices
    ) {
        self.label = label
        _selection = selection
        self.identifier = identifier
        self.choices = choices
    }

    var body: some View {
        Picker(label, selection: $selection, content: choices)
            .pickerStyle(.wheel)
            .labelsHidden()
            .frame(maxWidth: .infinity)
            .clipped()
            .accessibilityIdentifier(identifier)
    }
}
