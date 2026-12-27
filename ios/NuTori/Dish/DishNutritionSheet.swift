import NuToriCore
import SwiftUI

struct DishNutritionSheet: View {
    let contents: DishContents
    let save: (IngredientEntry) -> Void

    var body: some View {
        let draft = DishNutritionDraft(contents: contents, typed: typed)
        NavigationStack {
            List {
                Section {
                    ForEach(draft.fields, id: \.nutrient) { field in
                        NutrientFieldRow(field: field, focus: $focusedNutrient) {
                            typed[field.nutrient] = $0
                        }
                    }
                } footer: {
                    VStack(alignment: .leading, spacing: 8) {
                        ForEach(draft.notes, id: \.self) { note in
                            Text(note)
                        }
                    }
                }
            }
            .accessibilityIdentifier("dish-nutrition-sheet")
            .navigationTitle("栄養")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("キャンセル", action: dismiss.callAsFunction)
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("保存") {
                        if let entry = draft.entry {
                            save(entry)
                        }
                        dismiss()
                    }
                    .disabled(!draft.canSave)
                }
                ToolbarItemGroup(placement: .keyboard) {
                    if focusedNutrient != nil {
                        Spacer()
                        Button("完了") {
                            focusedNutrient = nil
                        }
                    }
                }
            }
        }
        .presentationDetents([.medium, .large])
        .interactiveDismissDisabled(draft.entry != nil || !draft.canSave)
    }

    init(contents: DishContents, save: @escaping (IngredientEntry) -> Void) {
        self.contents = contents
        self.save = save
    }

    @State private var typed: [Nutrient: String] = [:]
    @FocusState private var focusedNutrient: Nutrient?
    @Environment(\.dismiss) private var dismiss
}
