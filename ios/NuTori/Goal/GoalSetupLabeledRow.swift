import SwiftUI

struct GoalSetupLabeledRow<Field: View>: View {
    let label: String
    @ViewBuilder let field: () -> Field
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    init(_ label: String, @ViewBuilder field: @escaping () -> Field) {
        self.label = label
        self.field = field
    }

    var body: some View {
        if dynamicTypeSize.isAccessibilitySize {
            VStack(alignment: .leading, spacing: 8) {
                Text(label)
                    .accessibilityHidden(true)
                field()
            }
        } else {
            LabeledContent(label, content: field)
        }
    }
}
