public import Foundation
public import NuToriAPI

public struct IngredientSyncing: CacheApplying, RecordKindWrites {
    public static let kindName = RecordKindName.ingredient

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { self }

    public struct Current: Sendable, Equatable {
        public let ingredients: [Ingredient]
        public let removedIngredientIds: [UUID]
    }

    public init() {}

    public func syncWrite(for entry: PendingEntry) throws -> SyncWrite {
        let pending = try PendingIngredientWrite(entry: entry)
        switch pending.write {
        case .update(let ingredientId, let quantity):
            return .updateIngredient(
                writeId: pending.writeId, ingredientId: ingredientId, quantity: quantity)
        case .enter(let ingredient):
            return .enterIngredient(writeId: pending.writeId, ingredient: ingredient)
        case .delete(let ingredientId):
            return .deleteIngredient(writeId: pending.writeId, ingredientId: ingredientId)
        }
    }

    public func undeliveredRecords(of entry: PendingEntry) -> [UndeliveredRecords.Record] {
        guard let pending = try? PendingIngredientWrite(entry: entry) else { return [] }
        switch pending.write {
        case .update(let ingredientId, _):
            return [UndeliveredRecords.Record(kind: name, id: ingredientId)]
        case .enter(let ingredient):
            return [UndeliveredRecords.Record(kind: name, id: ingredient.id)]
        case .delete:
            return []
        }
    }

    public func rejection(
        of entry: PendingEntry,
        reason: SyncWriteResult.RejectionReason,
        current: SyncWriteResult.Current?,
        shown: ShownRecords
    ) throws -> KindRejection {
        let pending = try PendingIngredientWrite(entry: entry)
        switch pending.write {
        case .update(let ingredientId, let quantity):
            let subject: (RejectedMealLine.IngredientPlace) -> RejectedMealLine.Subject? =
                switch (reason, current) {
                case (.ingredientsReplaced, _): { .replacedIngredient($0, attempted: quantity) }
                case (_, .value): { .ingredientQuantity($0, attempted: quantity) }
                case (_, .deleted), (_, .absent): { .goneIngredient($0) }
                case (_, nil): { _ in nil }
                }
            let rejectedWrite = shown.ingredientPlace(of: ingredientId).flatMap { meal, place in
                subject(place).map {
                    RejectedWrite(
                        writeId: pending.writeId, reason: reason,
                        record: .mealEdit(RejectedMealLine(meal: meal, subject: $0)))
                }
            }
            if case .absent = current {
                return KindRejection(
                    rejectedWrite: rejectedWrite,
                    removingChanges: [.ingredientDeletion(ingredientId: ingredientId)])
            }
            return KindRejection(rejectedWrite: rejectedWrite, removingChanges: [])
        case .enter(let entered):
            return KindRejection(
                rejectedWrite: shown.dishPlace(of: entered.dishId).map { meal, dish in
                    RejectedWrite(
                        writeId: pending.writeId, reason: reason,
                        record: .mealEdit(
                            RejectedMealLine(
                                meal: meal,
                                subject: entered.replacedIngredientIds.isEmpty
                                    ? .addedIngredient(
                                        name: entered.name, positionInDish: entered.positionInDish,
                                        dish: dish)
                                    : .enteredNutrition(dish))))
                },
                removingChanges: [.ingredientDeletion(ingredientId: entered.id)])
        case .delete:
            guard case .value(.ingredient(let synced)) = current else { return KindRejection.none }
            return KindRejection(
                rejectedWrite: shown.place(of: Ingredient(synced)).map { meal, place in
                    RejectedWrite(
                        writeId: pending.writeId, reason: reason,
                        record: .mealEdit(
                            RejectedMealLine(
                                meal: meal,
                                subject: reason == .lastIngredient
                                    ? .lastIngredientDeletion(place) : .ingredientDeletion(place))))
                },
                removingChanges: [])
        }
    }

    public func entering(_ entered: NewIngredient, enqueuing write: PendingIngredientWrite) throws
        -> SyncBoxResult
    {
        SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: entered.replacedIngredientIds.map { .ingredientDeletion(ingredientId: $0) }
                + [.ingredient(SyncedIngredient(Ingredient(entered)))]
        )
    }

    public func deleting(ingredientId: UUID, enqueuing write: PendingIngredientWrite) throws
        -> SyncBoxResult
    {
        SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: [.ingredientDeletion(ingredientId: ingredientId)]
        )
    }

    public func correcting(
        _ ingredient: Ingredient, to quantity: Double, enqueuing write: PendingIngredientWrite
    ) throws -> SyncBoxResult? {
        guard AcceptedRange.ingredientQuantity.bounds.contains(quantity),
            quantity != ingredient.quantity
        else { return nil }
        let corrected = ingredient.withQuantity(quantity, source: .corrected)
        return SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: [.ingredient(SyncedIngredient(corrected))]
        )
    }

    public func apply(_ changes: [SyncChange], to cache: any KeyedRecordCache<Ingredient, UUID>)
        throws
    {
        let current = current(from: changes)
        for record in current.ingredients {
            try cache.upsert(record)
        }
        for recordId in current.removedIngredientIds {
            try cache.remove(id: recordId)
        }
    }

    public func erase(_ cache: any KeyedRecordCache<Ingredient, UUID>) throws {
        try cache.removeAll()
    }

    public func current(from changes: [SyncChange]) -> Current {
        var ingredients: [Ingredient] = []
        var removedIngredientIds: [UUID] = []
        for change in changes {
            if case .ingredient(let synced) = change {
                ingredients.append(Ingredient(synced))
            } else if case .ingredientDeletion(let ingredientId) = change {
                removedIngredientIds.append(ingredientId)
            }
        }
        return Current(ingredients: ingredients, removedIngredientIds: removedIngredientIds)
    }
}

extension Ingredient {
    init(_ entered: NewIngredient) {
        self.init(
            id: entered.id,
            dishId: entered.dishId,
            name: entered.name,
            quantity: entered.quantity,
            quantitySource: .corrected,
            unit: entered.unit,
            edibleGramsPerUnit: 1,
            positionInDish: entered.positionInDish,
            nutrientSource: .entered(basisGrams: entered.quantity),
            nutrients: Dictionary(
                uniqueKeysWithValues: entered.nutrients.compactMap { name, value in
                    Nutrient(rawValue: name).map { ($0, value) }
                }),
            addedByUser: true
        )
    }

    init(_ ingredient: SyncedIngredient) {
        self.init(
            id: ingredient.id,
            dishId: ingredient.dishId,
            name: ingredient.name,
            quantity: ingredient.quantity,
            quantitySource: QuantitySource(ingredient.quantitySource),
            unit: ingredient.unit,
            edibleGramsPerUnit: ingredient.edibleGramsPerUnit,
            positionInDish: ingredient.positionInDish,
            nutrientSource: NutrientSource(ingredient.nutrientSource),
            nutrients: Dictionary(
                uniqueKeysWithValues: ingredient.nutrients.compactMap { name, value in
                    Nutrient(rawValue: name).map { ($0, value) }
                }),
            addedByUser: ingredient.addedByUser
        )
    }
}

extension QuantitySource {
    init(_ source: SyncedQuantitySource) {
        switch source {
        case .estimated: self = .estimated
        case .corrected: self = .corrected
        }
    }
}

extension SyncedQuantitySource {
    init(_ source: QuantitySource) {
        switch source {
        case .estimated: self = .estimated
        case .corrected: self = .corrected
        }
    }
}

extension SyncedIngredient {
    init(_ ingredient: Ingredient) {
        self.init(
            id: ingredient.id,
            dishId: ingredient.dishId,
            name: ingredient.name,
            quantity: ingredient.quantity,
            quantitySource: SyncedQuantitySource(ingredient.quantitySource),
            unit: ingredient.unit,
            edibleGramsPerUnit: ingredient.edibleGramsPerUnit,
            positionInDish: ingredient.positionInDish,
            nutrientSource: SyncedIngredient.NutrientSource(ingredient.nutrientSource),
            nutrients: Dictionary(
                uniqueKeysWithValues: ingredient.nutrients.map { ($0.key.rawValue, $0.value) }),
            addedByUser: ingredient.addedByUser
        )
    }
}

extension SyncedIngredient.NutrientSource {
    init(_ source: NutrientSource) {
        switch source {
        case .nutritionLabel(let basisGrams): self = .nutritionLabel(basisGrams: basisGrams)
        case .entered(let basisGrams): self = .entered(basisGrams: basisGrams)
        case .foodComposition(let foodNumber): self = .foodComposition(foodNumber: foodNumber)
        case .estimated: self = .estimated
        case .shopPublished(let basisGrams, let publication):
            self = .shopPublished(
                basisGrams: basisGrams,
                publication: SyncedIngredient.ShopPublication(
                    shop: publication.shop, tableURL: publication.tableURL,
                    checkedAt: publication.checkedAt))
        }
    }
}

extension NutrientSource {
    init(_ source: SyncedIngredient.NutrientSource) {
        switch source {
        case .nutritionLabel(let basisGrams): self = .nutritionLabel(basisGrams: basisGrams)
        case .entered(let basisGrams): self = .entered(basisGrams: basisGrams)
        case .foodComposition(let foodNumber): self = .foodComposition(foodNumber: foodNumber)
        case .estimated: self = .estimated
        case .shopPublished(let basisGrams, let publication):
            self = .shopPublished(
                basisGrams: basisGrams,
                publication: ShopPublication(
                    shop: publication.shop, tableURL: publication.tableURL,
                    checkedAt: publication.checkedAt))
        }
    }
}
