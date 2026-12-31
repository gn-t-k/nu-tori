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
            ingredientSection
            nutrientBreakdown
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
        .onChange(of: offer.offersIngredientEdits) { _, offered in
            if !offered {
                sheet = nil
            }
        }
        .sheet(item: $sheet) { sheet in
            switch sheet {
            case .nutrition:
                DishNutritionSheet(contents: contents) { entry in
                    Task { await performEdit(.enterIngredient(entry)) }
                }
            case .ingredientAddition:
                IngredientAdditionSheet(dish: contents.dish, draft: IngredientAdditionDraft()) {
                    edit in
                    Task { await performEdit(edit) }
                }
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
    @State private var sheet: Sheet?
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.timeZone) private var timeZone

    private enum Field: Hashable {
        case name
        case quantity
        case ingredient(UUID)
    }

    private enum Sheet: Identifiable {
        case nutrition
        case ingredientAddition

        var id: Self { self }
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

    @ViewBuilder private var ingredientSection: some View {
        let items = offer.ingredients ?? []
        if !items.isEmpty || offer.addingIngredient != nil || offer.failedAdditionText != nil
            || offer.offersIngredientEdits
        {
            Section("材料") {
                ForEach(items, id: \.rowId) { item in
                    switch item {
                    case .record(let ingredient, let below):
                        VStack(alignment: .leading, spacing: 4) {
                            ingredientRow(ingredient)
                            publishedSource(of: ingredient.nutrientSource)
                            RejectedMealLinesText(lines: below)
                        }
                        .swipeActions(edge: .trailing) {
                            if offer.deletesIngredients {
                                Button(role: .destructive) {
                                    focusedField = nil
                                    Task { await performEdit(.deleteIngredient(ingredient)) }
                                } label: {
                                    Label("削除", systemImage: "trash")
                                }
                            }
                        }
                    case .rejected(let line):
                        RejectedMealLinesText(lines: [line])
                    }
                }
                if let adding = offer.addingIngredient {
                    addingIngredientRow(adding)
                }
                if let text = offer.failedAdditionText {
                    Text(text)
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                        .accessibilityIdentifier("dish-ingredient-addition-failed")
                }
                if offer.offersIngredientEdits {
                    Button("材料を足す") {
                        open(.ingredientAddition)
                    }
                    .accessibilityIdentifier("dish-add-ingredient")
                }
            }
        }
    }

    private func addingIngredientRow(
        _ adding: MealEditOffer.DishScreenOffer.AddingIngredient
    ) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 8) {
                Text(adding.name)
                Spacer()
                Text("—")
                    .foregroundStyle(.secondary)
            }
            if let note = adding.note {
                DishProgressNoteText(note: note)
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("dish-adding-ingredient")
    }

    private func open(_ sheet: Sheet) {
        focusedField = nil
        self.sheet = sheet
    }

    private func badge(of kind: NutrientSource.Kind) -> (badge: OutlinedBadge, identifier: String)?
    {
        switch kind {
        case .published: (.published, "published-badge")
        case .entered: (.entered, "entered-badge")
        case .foodComposition, .estimated: nil
        }
    }

    @ViewBuilder private func publishedSource(of source: NutrientSource) -> some View {
        if let text = NutritionText.publishedSource(source, in: timeZone) {
            Group {
                if case .shopPublished(_, let publication) = source {
                    Link(destination: publication.tableURL) {
                        Text(text)
                            .frame(minHeight: 44)
                            .contentShape(.rect)
                    }
                } else {
                    Text(text)
                        .foregroundStyle(.secondary)
                }
            }
            .font(.footnote)
            .accessibilityIdentifier("published-source")
        }
    }

    private func ingredientRow(_ ingredient: Ingredient) -> some View {
        let name = Text(ingredient.name)
        return HStack(spacing: 8) {
            if let (outlined, identifier) = badge(of: ingredient.nutrientSource.kind) {
                let badge = outlined.accessibilityIdentifier(identifier)
                if dynamicTypeSize.isAccessibilitySize {
                    // DESIGN.md（間隔は標準に任せる）に従わず数値を渡す。ItemWrappingLayout は既定の間隔を持たないので、食事の画面の料理の行とそろえる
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
            .disabled(!offer.offersIngredientEdits)
            .accessibilityLabel("\(ingredient.name)の量")
            .accessibilityIdentifier("dish-ingredient-quantity")
            Text(ingredient.unit)
                .foregroundStyle(.secondary)
        }
    }

    @ViewBuilder private var nutrientBreakdown: some View {
        let breakdown = DishNutrientBreakdown(contents)
        let groups = breakdown.groups
        if offer.ingredients != nil {
            ForEach(Array(groups.enumerated()), id: \.element.title) { index, group in
                Section {
                    ForEach(group.rows, id: \.nutrient) { row in
                        LabeledContent(row.name) {
                            Text(row.text)
                                .monospacedDigit()
                                .foregroundStyle(
                                    row.isUnknown ? Color(.secondaryLabel) : Color(.label))
                        }
                    }
                    if index == 0 {
                        nutritionEntryButton
                    }
                } header: {
                    Text(group.title)
                } footer: {
                    if index == groups.count - 1, let note = breakdown.note {
                        Text(note)
                    }
                }
            }
        } else if offer.offersIngredientEdits {
            Section(groups[0].title) {
                nutritionEntryButton
            }
        }
    }

    @ViewBuilder private var nutritionEntryButton: some View {
        if offer.offersIngredientEdits {
            Button("栄養を数字で入れる") {
                open(.nutrition)
            }
            .accessibilityIdentifier("dish-enter-nutrition")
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
