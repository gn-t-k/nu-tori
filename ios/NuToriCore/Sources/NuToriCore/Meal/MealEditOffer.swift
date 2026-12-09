public import Foundation

public struct MealEditOffer: Hashable, Sendable {
    let card: MealCard

    public init(card: MealCard) {
        self.card = card
    }

    public var addDishWaitNote: String? {
        mealAwaitsEstimation ? "推定が終わると足せます。" : nil
    }

    public func rowDeletion(of dishId: UUID) -> Deletion {
        if mealAwaitsEstimation {
            return .hidden
        }
        let dishes = card.contents.dishes
        return dishes.contains(where: { $0.dish.id == dishId })
            && !dishes.contains(where: { $0.dish.id != dishId })
            ? .mealAfterConfirmation : .dish
    }

    public func dishScreen(dishId: UUID, rejectedLines: [RejectedLine]) -> DishScreenOffer? {
        guard let contents = card.contents.dishes.first(where: { $0.dish.id == dishId }) else {
            return nil
        }
        let editable = !mealAwaitsEstimation && !contents.progress.isWaiting
        let quantity = quantityField(of: contents)
        let lines = RejectedLinesOnDishScreen(
            contents: contents, in: card, rejectedLines: rejectedLines)
        return DishScreenOffer(
            contents: contents,
            nameAndQuantity: editable
                ? .editable(quantity: quantity) : .disabled(quantity: quantity),
            belowHeader: lines.belowHeader,
            ingredients: !mealAwaitsEstimation && contents.showsIngredientsAndNutrients
                ? lines.ingredients : nil,
            deletion: rowDeletion(of: dishId))
    }

    public enum Deletion: Hashable, Sendable {
        case hidden
        case dish
        case mealAfterConfirmation
    }

    public struct DishScreenOffer: Hashable, Sendable {
        public let contents: DishContents
        public let nameAndQuantity: NameAndQuantity
        public let belowHeader: [RejectedMealLine]
        public let ingredients: [RecordListItem<Ingredient>]?
        public let deletion: Deletion

        public var progressNote: DishRow.Note? { contents.row.note }

        public var editsNameAndQuantity: Bool {
            if case .editable = nameAndQuantity { true } else { false }
        }

        public func footerNote(editingName: Bool) -> String? {
            guard editsNameAndQuantity else { return "推定が終わると直せます。" }
            guard editingName, contents.reestimatesOnRename else { return nil }
            return contents.dish.quantity?.source == .corrected
                ? "名前を変えると、材料を推定し直します。量はそのままです。"
                : "名前を変えると、量と材料を推定し直します。"
        }

        public enum NameAndQuantity: Hashable, Sendable {
            case editable(quantity: QuantityField?)
            case disabled(quantity: QuantityField?)
        }

        public struct QuantityField: Hashable, Sendable {
            public let text: String
            public let unit: String
            public let showsEstimateBadge: Bool

            public var placeholder: String { "—" }
        }
    }

    private var mealAwaitsEstimation: Bool { card.state.awaitsPhotoEstimation }

    private func quantityField(of contents: DishContents) -> DishScreenOffer.QuantityField? {
        contents.dish.quantity.map { quantity in
            DishScreenOffer.QuantityField(
                text: contents.shownQuantity.map { QuantityFieldText.text($0.value) } ?? "",
                unit: quantity.unit,
                showsEstimateBadge: contents.row.showsEstimateBadge)
        }
    }
}

private struct RejectedLinesOnDishScreen {
    let belowHeader: [RejectedMealLine]
    let ingredients: [RecordListItem<Ingredient>]

    init(contents: DishContents, in card: MealCard, rejectedLines: [RejectedLine]) {
        let dishId = contents.dish.id
        var belowHeader: [RejectedMealLine] = []
        var belowIngredient: [UUID: [RejectedMealLine]] = [:]
        var inList: [(position: Int, line: RejectedMealLine)] = []
        for line in RejectedMealLine.lines(of: card.meal, among: rejectedLines) {
            switch line.placement(in: card) {
            case .belowDish(dishId): belowHeader.append(line)
            case .belowIngredient(let ingredientId):
                belowIngredient[ingredientId, default: []].append(line)
            case .inIngredientList(dishId, let position): inList.append((position, line))
            case .timeline, .belowEatenAt, .belowDish, .inDishList, .inIngredientList:
                break
            }
        }
        self.belowHeader = belowHeader
        ingredients = RecordListItem.interleaving(
            contents.ingredients.map { ($0.positionInDish, $0, belowIngredient[$0.id] ?? []) },
            inList)
    }
}
