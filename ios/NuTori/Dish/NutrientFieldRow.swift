import NuToriCore
import SwiftUI

struct NutrientFieldRow: View {
    let field: NutrientField
    let focus: FocusState<Nutrient?>.Binding
    let write: (String) -> Void

    var body: some View {
        HStack(spacing: 8) {
            Text(field.name)
            TextField(field.placeholder, text: Binding(get: { field.text }, set: { write($0) }))
                .keyboardType(.decimalPad)
                .multilineTextAlignment(.trailing)
                .monospacedDigit()
                .foregroundStyle(Color.accentColor)
                .focused(focus, equals: field.nutrient)
                .accessibilityLabel(field.name)
                .accessibilityIdentifier("nutrient-\(field.nutrient.rawValue)")
            Text(field.unit)
                .foregroundStyle(.secondary)
        }
    }
}
