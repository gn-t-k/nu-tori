public import Foundation
public import NuToriAPI

public struct DishSyncing: CacheApplying, RecordKindWrites {
    public static let kindName = RecordKindName.dish

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { self }

    public struct Current: Sendable, Equatable {
        public let dishes: [Dish]
        public let removedDishIds: [UUID]
    }

    public init() {}

    public func syncWrite(for entry: PendingEntry) throws -> SyncWrite {
        let pending = try PendingDishWrite(entry: entry)
        switch pending.write {
        case .create(let dish):
            return .createDish(writeId: pending.writeId, dish: dish)
        case .update(let correction), .rename(let correction):
            return .updateDish(writeId: pending.writeId, correction: correction)
        case .delete(let dishId):
            return .deleteDish(writeId: pending.writeId, dishId: dishId)
        case .estimateIngredient(let request):
            return .estimateDishIngredient(
                writeId: pending.writeId, dishId: request.dishId, name: request.name,
                amount: request.amount)
        }
    }

    public func undeliveredRecords(of entry: PendingEntry) -> [UndeliveredRecords.Record] {
        guard let pending = try? PendingDishWrite(entry: entry) else { return [] }
        switch pending.write {
        case .create(let dish): return [UndeliveredRecords.Record(kind: .meal, id: dish.mealId)]
        case .update(let correction), .rename(let correction):
            return [UndeliveredRecords.Record(kind: name, id: correction.id)]
        case .estimateIngredient(let request):
            return [UndeliveredRecords.Record(kind: name, id: request.dishId)]
        case .delete(let dishId): return [UndeliveredRecords.Record(kind: name, id: dishId)]
        }
    }

    public func rejection(
        of entry: PendingEntry,
        reason: SyncWriteResult.RejectionReason,
        current: SyncWriteResult.Current?,
        shown: ShownRecords
    ) throws -> KindRejection {
        let pending = try PendingDishWrite(entry: entry)
        func rejected(_ meal: Meal, _ subject: RejectedMealLine.Subject) -> RejectedWrite {
            RejectedWrite(
                writeId: pending.writeId, reason: reason,
                record: .mealEdit(RejectedMealLine(meal: meal, subject: subject)))
        }
        switch (pending.write, current) {
        case (.create(let dish), .absent):
            return KindRejection(
                rejectedWrite: shown.meals[dish.mealId].map {
                    rejected(
                        $0,
                        .addedDish(
                            RejectedMealLine.DishPlace(
                                id: dish.id, name: dish.name, positionInMeal: dish.positionInMeal)))
                },
                removingChanges: [.dishDeletion(dishId: dish.id)])
        case (.update(let correction), .absent), (.rename(let correction), .absent):
            return KindRejection(
                rejectedWrite: shown.dishPlace(of: correction.id).map {
                    rejected($0.meal, .goneDish($0.place))
                },
                removingChanges: [.dishDeletion(dishId: correction.id)])
        case (.update(let correction), .deleted), (.rename(let correction), .deleted):
            return KindRejection(
                rejectedWrite: shown.dishPlace(of: correction.id).map {
                    rejected($0.meal, .goneDish($0.place))
                },
                removingChanges: [])
        case (.rename(let correction), .value):
            return KindRejection(
                rejectedWrite: shown.dishPlace(of: correction.id).map {
                    rejected($0.meal, .dishName($0.place, attempted: correction.name))
                },
                removingChanges: [])
        case (.update(let correction), .value):
            guard let quantity = correction.quantity,
                let unit = shown.dishes[correction.id]?.quantity?.unit
            else { return KindRejection.none }
            return KindRejection(
                rejectedWrite: shown.dishPlace(of: correction.id).map {
                    rejected(
                        $0.meal, .dishQuantity($0.place, attempted: quantity.value, unit: unit))
                },
                removingChanges: [])
        case (.estimateIngredient(let request), .absent):
            return KindRejection(
                rejectedWrite: shown.dishPlace(of: request.dishId).map {
                    rejected($0.meal, .goneDish($0.place))
                },
                removingChanges: [.dishDeletion(dishId: request.dishId)])
        case (.estimateIngredient(let request), .deleted):
            return KindRejection(
                rejectedWrite: shown.dishPlace(of: request.dishId).map {
                    rejected($0.meal, .goneDish($0.place))
                },
                removingChanges: [])
        case (.estimateIngredient(let request), .value):
            return KindRejection(
                rejectedWrite: shown.dishPlace(of: request.dishId).map {
                    rejected(
                        $0.meal,
                        .addedIngredient(
                            name: request.name,
                            positionInDish: shown.nextPosition(inDish: request.dishId),
                            dish: $0.place))
                },
                removingChanges: [])
        case (.estimateIngredient, nil), (.create, .value), (.create, .deleted), (.create, nil),
            (.update, nil),
            (.rename, nil), (.delete, _):
            return KindRejection.none
        }
    }

    public func adding(_ dish: Dish, enqueuing write: PendingDishWrite) throws -> SyncBoxResult {
        SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: [.dish(SyncedDish(dish))]
        )
    }

    public func estimatingIngredient(enqueuing write: PendingDishWrite) throws -> SyncBoxResult {
        SyncBoxResult(enqueuing: [try write.entry()], changes: [])
    }

    public func correcting(_ edit: DishEdit, enqueuing write: PendingDishWrite) throws
        -> SyncBoxResult
    {
        SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: [.dish(SyncedDish(edit.dish))]
                + edit.ingredients.map { .ingredient(SyncedIngredient($0)) }
        )
    }

    public func deleting(
        dishId: UUID, ingredientIds: [UUID], enqueuing write: PendingDishWrite
    ) throws -> SyncBoxResult {
        SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: [.dishDeletion(dishId: dishId)]
                + DishEstimationStatusSyncing.removing(dishId: dishId)
                + ingredientIds.map { .ingredientDeletion(ingredientId: $0) }
        )
    }

    public func apply(_ changes: [SyncChange], to cache: any KeyedRecordCache<Dish, UUID>)
        throws
    {
        let current = current(from: changes)
        for record in current.dishes {
            try cache.upsert(record)
        }
        for recordId in current.removedDishIds {
            try cache.remove(id: recordId)
        }
    }

    public func erase(_ cache: any KeyedRecordCache<Dish, UUID>) throws {
        try cache.removeAll()
    }

    public func current(from changes: [SyncChange]) -> Current {
        var dishes: [Dish] = []
        var removedDishIds: [UUID] = []
        for change in changes {
            if case .dish(let synced) = change {
                dishes.append(Dish(synced))
            } else if case .dishDeletion(let dishId) = change {
                removedDishIds.append(dishId)
            }
        }
        return Current(dishes: dishes, removedDishIds: removedDishIds)
    }
}

extension Dish {
    init(_ dish: SyncedDish) {
        self.init(
            id: dish.id,
            mealId: dish.mealId,
            name: dish.name,
            quantity: dish.quantity.map {
                Quantity(value: $0.value, unit: $0.unit, source: QuantitySource($0.source))
            },
            positionInMeal: dish.positionInMeal,
            version: dish.version
        )
    }
}

extension SyncedDish {
    init(_ dish: Dish) {
        self.init(
            id: dish.id,
            mealId: dish.mealId,
            name: dish.name,
            quantity: dish.quantity.map {
                Quantity(value: $0.value, unit: $0.unit, source: SyncedQuantitySource($0.source))
            },
            positionInMeal: dish.positionInMeal,
            version: dish.version
        )
    }
}

extension UnsentDishWrite {
    public static func byDishId(in entries: [PendingEntry]) -> [UUID: UnsentDishWrite] {
        Dictionary(entries.compactMap(unsent(in:)), uniquingKeysWith: { _, last in last })
    }

    private static func unsent(in entry: PendingEntry) -> (UUID, UnsentDishWrite)? {
        if entry.kind == DishSyncing.kindName {
            switch (try? PendingDishWrite(entry: entry))?.write {
            case .create(let dish): return (dish.id, .estimation)
            case .rename(let correction): return (correction.id, .estimation)
            case .estimateIngredient(let addition):
                return (addition.dishId, .ingredientAddition(name: addition.name))
            case .update, .delete, nil: return nil
            }
        }
        if entry.kind == IngredientSyncing.kindName {
            switch (try? PendingIngredientWrite(entry: entry))?.write {
            case .enter(let ingredient): return (ingredient.dishId, .ingredientEntry)
            case .update, .delete, nil: return nil
            }
        }
        return nil
    }
}
