import NuToriCore
import SwiftUI

struct IngredientAdditionSheet: View {
    let dish: Dish
    let save: (UserEdit) -> Void

    var body: some View {
        let edit = draft.edit(for: dish)
        NavigationStack {
            List {
                Section {
                    textRow("名前") {
                        TextField("", text: $draft.name)
                            .accessibilityIdentifier("ingredient-addition-name")
                    }
                    textRow("量") {
                        TextField(draft.amountPlaceholder, text: $draft.amount)
                            .accessibilityIdentifier("ingredient-addition-amount")
                    }
                } footer: {
                    if let note = draft.amountNote {
                        Text(note)
                            .accessibilityIdentifier("ingredient-addition-amount-note")
                    }
                }
                Section {
                    Toggle("栄養を自分で入れる", isOn: $draft.entersNutrients)
                        .accessibilityIdentifier("ingredient-addition-enters-nutrients")
                    if draft.entersNutrients {
                        ForEach(draft.nutrientFields, id: \.nutrient) { field in
                            NutrientFieldRow(field: field, focus: $focusedNutrient) {
                                draft.typedNutrients[field.nutrient] = $0
                            }
                        }
                    }
                } footer: {
                    Text(draft.switchNote)
                }
            }
            .animation(.default, value: draft.entersNutrients)
            .onChange(of: draft.name) { _, typed in
                let limited = IngredientAdditionDraft.nameFieldText(typed: typed)
                if limited != typed {
                    draft.name = limited
                }
            }
            .onChange(of: draft.amount) { _, typed in
                let limited = IngredientAdditionDraft.amountFieldText(typed: typed)
                if limited != typed {
                    draft.amount = limited
                }
            }
            .accessibilityIdentifier("ingredient-addition-sheet")
            .navigationTitle("材料を足す")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("キャンセル", action: dismiss.callAsFunction)
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("保存") {
                        if let edit {
                            save(edit)
                        }
                        dismiss()
                    }
                    .disabled(edit == nil)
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
        .interactiveDismissDisabled(draft != IngredientAdditionDraft())
    }

    init(dish: Dish, draft: IngredientAdditionDraft, save: @escaping (UserEdit) -> Void) {
        self.dish = dish
        self.save = save
        _draft = State(initialValue: draft)
    }

    @State private var draft: IngredientAdditionDraft
    @FocusState private var focusedNutrient: Nutrient?
    @Environment(\.dismiss) private var dismiss

    private func textRow(_ title: String, @ViewBuilder field: () -> some View) -> some View {
        HStack(spacing: 8) {
            Text(title)
            field()
                .submitLabel(.done)
                .multilineTextAlignment(.trailing)
                .foregroundStyle(Color.accentColor)
                .accessibilityLabel(title)
        }
    }
}
