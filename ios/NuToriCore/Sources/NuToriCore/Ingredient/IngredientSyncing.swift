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
        }
    }

    public func undeliveredRecords(of entry: PendingEntry) -> [UndeliveredRecords.Record] {
        guard let pending = try? PendingIngredientWrite(entry: entry) else { return [] }
        switch pending.write {
        case .update(let ingredientId, _):
            return [UndeliveredRecords.Record(kind: name, id: ingredientId)]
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
        }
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
                })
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
                uniqueKeysWithValues: ingredient.nutrients.map { ($0.key.rawValue, $0.value) })
        )
    }
}

extension SyncedIngredient.NutrientSource {
    init(_ source: NutrientSource) {
        switch source {
        case .nutritionLabel(let basisGrams): self = .nutritionLabel(basisGrams: basisGrams)
        case .foodComposition(let foodNumber): self = .foodComposition(foodNumber: foodNumber)
        case .estimated: self = .estimated
        }
    }
}

extension NutrientSource {
    init(_ source: SyncedIngredient.NutrientSource) {
        switch source {
        case .nutritionLabel(let basisGrams): self = .nutritionLabel(basisGrams: basisGrams)
        case .foodComposition(let foodNumber): self = .foodComposition(foodNumber: foodNumber)
        case .estimated: self = .estimated
        }
    }
}
