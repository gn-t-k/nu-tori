import Foundation
import NuToriCore
import SwiftUI

struct DishScreen: View {
    let offer: MealEditOffer.DishScreenOffer
    let performEdit: (UserEdit) async -> Void
    let deleteMeal: () -> Void

    var body: some View {
        List {
            nameAndQuantity
            if let ingredients = offer.ingredients {
                if !ingredients.isEmpty {
                    Section("材料") {
                        ForEach(ingredients, id: \.rowId) { item in
                            switch item {
                            case .record(let ingredient, let below):
                                VStack(alignment: .leading, spacing: 4) {
                                    ingredientRow(ingredient)
                                    RejectedMealLinesText(lines: below)
                                }
                            case .rejected(let line):
                                RejectedMealLinesText(lines: [line])
                            }
                        }
                    }
                }
                nutrientBreakdown
            }
            deletionSection
        }
        .navigationTitle(contents.dish.name)
        .navigationBarTitleDisplayMode(.inline)
        .accessibilityIdentifier("dish-screen")
        .toolbar {
            // 数字のキーボードには改行のキーが無いので、上に「完了」を置く。文字の欄は改行のキーで確定する
            ToolbarItemGroup(placement: .keyboard) {
                if focusedField != nil && focusedField != .name {
                    Spacer()
                    Button("完了") {
                        focusedField = nil
                    }
                }
            }
        }
        .onChange(of: focusedField) { previous, _ in
            if let previous {
                commit(previous)
            }
        }
        .onDisappear {
            // 打っている途中で「‹ 食事」で戻ると、欄を離れる前に画面が消えて上の onChange が呼ばれないので、ここで確定する
            if let focusedField {
                commit(focusedField)
            }
        }
    }

    init(
        offer: MealEditOffer.DishScreenOffer,
        performEdit: @escaping (UserEdit) async -> Void,
        deleteMeal: @escaping () -> Void,
        confirmsMealDeletion: Bool
    ) {
        self.offer = offer
        self.performEdit = performEdit
        self.deleteMeal = deleteMeal
        _confirmsMealDeletion = State(initialValue: confirmsMealDeletion)
    }

    @FocusState private var focusedField: Field?
    @State private var drafts: [Field: String] = [:]
    @State private var confirmsMealDeletion: Bool
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    private enum Field: Hashable {
        case name
        case quantity
        case ingredient(UUID)
    }

    private var contents: DishContents { offer.contents }

    private var nameAndQuantity: some View {
        Section {
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 12) {
                    valueField(
                        TextField("料理の名前", text: draft(.name, shown: contents.dish.name))
                            .submitLabel(.done)
                            .focused($focusedField, equals: .name)
                            .dishNameLimit(typed: drafts[.name]) { drafts[.name] = $0 },
                        editable: offer.editsNameAndQuantity, identifier: "dish-name")
                }
                if let note = offer.progressNote {
                    DishProgressNoteText(note: note)
                        .accessibilityIdentifier("dish-progress")
                }
                RejectedMealLinesText(lines: offer.belowHeader)
            }
            switch offer.nameAndQuantity {
            case .editable(quantity: let field?):
                quantityRow(field, editable: true)
            case .disabled(quantity: let field?):
                quantityRow(field, editable: false)
            case .editable(quantity: nil):
                EmptyView()
            case .disabled(quantity: nil):
                emptyQuantityRow
            }
        } footer: {
            if let note = offer.footerNote(editingName: focusedField == .name) {
                Text(note)
            }
        }
    }

    private func quantityRow(
        _ field: MealEditOffer.DishScreenOffer.QuantityField, editable: Bool
    ) -> some View {
        HStack(spacing: 8) {
            Text("量")
            valueField(
                TextField(field.placeholder, text: draft(.quantity, shown: field.text))
                    .keyboardType(.decimalPad)
                    .monospacedDigit()
                    .focused($focusedField, equals: .quantity),
                editable: editable, identifier: "dish-quantity")
            Text(field.unit)
                .foregroundStyle(.secondary)
            if field.showsEstimateBadge {
                OutlinedBadge.estimate
            }
        }
    }

    private var emptyQuantityRow: some View {
        HStack(spacing: 8) {
            Text("量")
            valueField(
                TextField("—", text: .constant("")), editable: false, identifier: "dish-quantity")
        }
    }

    private func valueField(_ field: some View, editable: Bool, identifier: String) -> some View {
        field
            .multilineTextAlignment(.trailing)
            // 押せない欄は、ここで Primary を指定していても、システムが押せない色（灰色）で描く（iOS 26.5 のシミュレーターで確かめた）
            .foregroundStyle(Color.accentColor)
            .disabled(!editable)
            .accessibilityIdentifier(identifier)
    }

    private func ingredientRow(_ ingredient: Ingredient) -> some View {
        let name = Text(ingredient.name)
        let badge = OutlinedBadge.nutritionLabel
            .accessibilityIdentifier("nutrition-label-badge")
        return HStack(spacing: 8) {
            if ingredient.nutrientSource.kind == .nutritionLabel {
                if dynamicTypeSize.isAccessibilitySize {
                    // DESIGN.md の Layout（間隔は標準に任せる）に従わず数値を渡す。ItemWrappingLayout は既定の間隔を持たないので、食事の画面の料理の行とそろえる
                    ItemWrappingLayout(spacing: 8, lineSpacing: 2) {
                        name
                        badge
                    }
                } else {
                    name
                    badge.fixedSize()
                }
            } else {
                name
            }
            TextField(
                "",
                text: draft(
                    .ingredient(ingredient.id), shown: QuantityFieldText.text(ingredient.quantity))
            )
            .keyboardType(.decimalPad)
            .multilineTextAlignment(.trailing)
            .monospacedDigit()
            .foregroundStyle(Color.accentColor)
            .focused($focusedField, equals: .ingredient(ingredient.id))
            .accessibilityLabel("\(ingredient.name)の量")
            .accessibilityIdentifier("dish-ingredient-quantity")
            Text(ingredient.unit)
                .foregroundStyle(.secondary)
        }
    }

    @ViewBuilder private var nutrientBreakdown: some View {
        let breakdown = DishNutrientBreakdown(contents)
        let groups = breakdown.groups
        ForEach(Array(groups.enumerated()), id: \.element.title) { index, group in
            Section {
                ForEach(group.rows, id: \.nutrient) { row in
                    LabeledContent(row.name) {
                        Text(row.text)
                            .monospacedDigit()
                            .foregroundStyle(row.isUnknown ? Color(.secondaryLabel) : Color(.label))
                    }
                }
            } header: {
                Text(group.title)
            } footer: {
                if index == groups.count - 1, let note = breakdown.note {
                    Text(note)
                }
            }
        }
    }

    @ViewBuilder private var deletionSection: some View {
        switch offer.deletion {
        case .hidden:
            EmptyView()
        case .dish:
            deletionButton {
                Task { await performEdit(.deleteDish(contents.dish)) }
            }
        case .mealAfterConfirmation:
            deletionButton {
                confirmsMealDeletion = true
            }
        }
    }

    private func deletionButton(_ delete: @escaping () -> Void) -> some View {
        Section {
            Button("この料理を削除", role: .destructive) {
                focusedField = nil
                delete()
            }
            .accessibilityIdentifier("dish-delete")
            .modifier(
                LastDishDeletionConfirmation(
                    isPresented: $confirmsMealDeletion, deleteMeal: deleteMeal))
        }
    }

    private func draft(_ field: Field, shown: String) -> Binding<String> {
        Binding(
            get: { drafts[field] ?? shown },
            set: { drafts[field] = $0 })
    }

    private func commit(_ field: Field) {
        guard let typed = drafts[field] else { return }
        let dish = contents.dish
        let ingredients = contents.ingredients
        Task {
            switch field {
            case .name:
                await performEdit(.renameDish(dish, to: typed))
            case .quantity:
                if let value = QuantityFieldText.value(typed: typed) {
                    await performEdit(.correctDishQuantity(dish, to: value))
                }
            case .ingredient(let ingredientId):
                if let ingredient = ingredients.first(where: { $0.id == ingredientId }),
                    let quantity = QuantityFieldText.value(typed: typed)
                {
                    await performEdit(.correctIngredientQuantity(ingredient, to: quantity))
                }
            }
            if drafts[field] == typed {
                drafts[field] = nil
            }
        }
    }
}
