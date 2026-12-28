public import Foundation
public import NuToriAPI

public struct MealSyncing: CacheApplying, RecordKindWrites {
    public static let kindName = RecordKindName.meal

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { self }

    public struct Current: Sendable, Equatable {
        public let meals: [Meal]
        public let removedMealIds: [UUID]
    }

    public init() {}

    public func syncWrite(for entry: PendingEntry) throws -> SyncWrite {
        let pending = try PendingMealWrite(entry: entry)
        switch pending.write {
        case .create(let meal, let sentText):
            return .createMeal(
                writeId: pending.writeId, meal: SyncedMeal(meal),
                sentText: sentText.map(SyncedSentText.init))
        case .createUsualDishMeal(let meal, let dishes):
            return .createUsualDishMeal(
                writeId: pending.writeId,
                meal: NewUsualDishMeal(
                    id: meal.id, eatenAt: meal.eatenAt,
                    eatenUtcOffsetSeconds: meal.eatenUtcOffsetSeconds, sentAt: meal.sentAt,
                    sentTimeZone: meal.sentTimeZone, dishes: dishes))
        case .update(let mealId, let eatenAt):
            return .updateMeal(writeId: pending.writeId, mealId: mealId, eatenAt: eatenAt)
        case .delete(let mealId):
            return .deleteMeal(writeId: pending.writeId, mealId: mealId)
        case .retryEstimation(let mealId):
            return .retryMealEstimation(writeId: pending.writeId, mealId: mealId)
        }
    }

    public func undeliveredRecords(of entry: PendingEntry) -> [UndeliveredRecords.Record] {
        guard let pending = try? PendingMealWrite(entry: entry) else { return [] }
        switch pending.write {
        case .create(let meal, _), .createUsualDishMeal(let meal, _):
            return [UndeliveredRecords.Record(kind: name, id: meal.id)]
        case .update(let mealId, _), .retryEstimation(let mealId):
            return [UndeliveredRecords.Record(kind: name, id: mealId)]
        case .delete: return []
        }
    }

    public func rejection(
        of entry: PendingEntry,
        reason: SyncWriteResult.RejectionReason,
        current: SyncWriteResult.Current?,
        shown: ShownRecords
    ) throws -> KindRejection {
        let pending = try PendingMealWrite(entry: entry)
        func rejected(_ record: RejectedWrite.Record) -> RejectedWrite {
            RejectedWrite(writeId: pending.writeId, reason: reason, record: record)
        }
        switch (pending.write, current) {
        case (.create(let meal, let sentText), .absent):
            return KindRejection(
                rejectedWrite: rejected(.meal(meal)),
                removingChanges: [.mealDeletion(mealId: meal.id)]
                    + (sentText.map { [.sentTextRemoval(sentTextId: $0.id)] } ?? [])
            )
        // 写しの料理と材料はサーバーに届いていないので、食事が無いと分かれば理由によらず外す
        case (.createUsualDishMeal(let meal, let dishes), .absent),
            (.createUsualDishMeal(let meal, let dishes), .deleted):
            return KindRejection(
                rejectedWrite: rejected(.meal(meal)),
                removingChanges: [.mealDeletion(mealId: meal.id)]
                    + dishes.flatMap { dish in
                        [.dishDeletion(dishId: dish.dishId)]
                            + dish.ingredients.map {
                                .ingredientDeletion(ingredientId: $0.ingredientId)
                            }
                    })
        case (.createUsualDishMeal(let meal, _), .value), (.createUsualDishMeal(let meal, _), nil):
            return KindRejection(rejectedWrite: rejected(.meal(meal)), removingChanges: [])
        case (.update(let mealId, _), .absent):
            return KindRejection(
                rejectedWrite: shown.meals[mealId].map {
                    rejected(.mealEdit(RejectedMealLine(meal: $0)))
                },
                removingChanges: [.mealDeletion(mealId: mealId)])
        case (.update(let mealId, _), .deleted):
            return KindRejection(
                rejectedWrite: shown.meals[mealId].map {
                    rejected(.mealEdit(RejectedMealLine(meal: $0)))
                },
                removingChanges: [])
        case (.update(let mealId, let eatenAt), .value(let change)):
            let serverMeal = self.current(from: [change]).meals.first
            return KindRejection(
                rejectedWrite: (shown.meals[mealId] ?? serverMeal).map {
                    rejected(
                        .mealEdit(RejectedMealLine(meal: $0, subject: .eatenAt(attempted: eatenAt)))
                    )
                },
                removingChanges: [])
        case (.retryEstimation(let mealId), .absent), (.retryEstimation(let mealId), .deleted):
            return KindRejection(
                rejectedWrite: shown.meals[mealId].map {
                    rejected(.mealEdit(RejectedMealLine(meal: $0)))
                },
                removingChanges: [.mealDeletion(mealId: mealId)]
                    + MealEstimationStatusSyncing.removing(mealId: mealId))
        case (.retryEstimation(let mealId), .value):
            return KindRejection(
                rejectedWrite: shown.meals[mealId].map {
                    rejected(.mealEdit(RejectedMealLine(meal: $0, subject: .estimationRetry)))
                },
                removingChanges: [])
        case (.create, .value), (.create, .deleted), (.create, nil), (.update, nil), (.delete, _),
            (.retryEstimation, nil):
            return KindRejection.none
        }
    }

    public func recording(
        _ meals: [Meal], sentText: SentText?, enqueuing writes: [PendingMealWrite]
    ) throws -> SyncBoxResult {
        let captionChanges: [SyncChange] =
            sentText.map {
                [
                    .sentText(SyncedSentText($0)),
                    .sentTextStatus(
                        SyncedSentTextStatus(
                            sentTextId: $0.id, classification: .meal, reply: .notRequested)),
                ]
            } ?? []
        return SyncBoxResult(
            enqueuing: try writes.map { try $0.entry() },
            changes: captionChanges + meals.map { .meal(SyncedMeal($0)) }
        )
    }

    func recordingUsualDishMeal(_ copy: UsualDishMealCopy, enqueuing write: PendingMealWrite)
        throws -> SyncBoxResult
    {
        SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: [.meal(SyncedMeal(copy.meal))] + copy.dishes.map { .dish(SyncedDish($0)) }
                + copy.ingredients.map { .ingredient(SyncedIngredient($0)) }
        )
    }

    public func correctingEatenAt(
        of meal: Meal, to eatenAt: Date, enqueuing write: PendingMealWrite
    )
        throws -> SyncBoxResult
    {
        let corrected = Meal(
            id: meal.id, eatenAt: eatenAt, eatenUtcOffsetSeconds: meal.eatenUtcOffsetSeconds,
            sentAt: meal.sentAt, sentTimeZone: meal.sentTimeZone, entry: meal.entry,
            photoIds: meal.photoIds)
        return SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: [.meal(SyncedMeal(corrected))]
        )
    }

    public func retryingEstimation(mealId: UUID, enqueuing write: PendingMealWrite) throws
        -> SyncBoxResult
    {
        SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: MealEstimationStatusSyncing.retrying(mealId: mealId))
    }

    public func deleting(
        mealId: UUID, dishes: [Dish], ingredients: [Ingredient], enqueuing write: PendingMealWrite
    ) throws -> SyncBoxResult {
        let dishIds = dishes.filter { $0.mealId == mealId }.map(\.id)
        let ingredientIds = ingredients.filter { dishIds.contains($0.dishId) }.map(\.id)
        return SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: [.mealDeletion(mealId: mealId)]
                + MealEstimationStatusSyncing.removing(mealId: mealId)
                + MealFeedbackSyncing.removing(mealId: mealId)
                + dishIds.map { .dishDeletion(dishId: $0) }
                + dishIds.flatMap { DishEstimationStatusSyncing.removing(dishId: $0) }
                + ingredientIds.map { .ingredientDeletion(ingredientId: $0) }
        )
    }

    public func apply(_ changes: [SyncChange], to cache: any KeyedRecordCache<Meal, UUID>) throws {
        let current = current(from: changes)
        for meal in current.meals {
            try cache.upsert(meal)
        }
        for mealId in current.removedMealIds {
            try cache.remove(id: mealId)
        }
    }

    public func erase(_ cache: any KeyedRecordCache<Meal, UUID>) throws {
        try cache.removeAll()
    }

    public func current(from changes: [SyncChange]) -> Current {
        var meals: [Meal] = []
        var removedMealIds: [UUID] = []
        for change in changes {
            if case .meal(let meal) = change {
                meals.append(Meal(meal))
            } else if case .mealDeletion(let mealId) = change {
                removedMealIds.append(mealId)
            }
        }
        return Current(meals: meals, removedMealIds: removedMealIds)
    }
}

extension SyncedMeal {
    init(_ meal: Meal) {
        self.init(
            id: meal.id,
            eatenAt: meal.eatenAt,
            eatenUtcOffsetSeconds: meal.eatenUtcOffsetSeconds,
            sentAt: meal.sentAt,
            sentTimeZone: meal.sentTimeZone,
            entryMethod: SyncedMeal.EntryMethod(meal.entry),
            photoIds: meal.photoIds
        )
    }
}

extension Meal {
    init(_ meal: SyncedMeal) {
        self.init(
            id: meal.id,
            eatenAt: meal.eatenAt,
            eatenUtcOffsetSeconds: meal.eatenUtcOffsetSeconds,
            sentAt: meal.sentAt,
            sentTimeZone: meal.sentTimeZone,
            entry: Meal.Entry(meal.entryMethod),
            photoIds: meal.photoIds
        )
    }
}

extension SyncedMeal.EntryMethod {
    init(_ entry: Meal.Entry) {
        switch entry {
        case .captured(let sentTextId): self = .captured(sentTextId: sentTextId)
        case .picked(let sentTextId): self = .picked(sentTextId: sentTextId)
        case .written(let sentTextId): self = .written(sentTextId: sentTextId)
        case .usualDish: self = .usualDish
        }
    }
}

extension Meal.Entry {
    init(_ entryMethod: SyncedMeal.EntryMethod) {
        switch entryMethod {
        case .captured(let sentTextId): self = .captured(sentTextId: sentTextId)
        case .picked(let sentTextId): self = .picked(sentTextId: sentTextId)
        case .written(let sentTextId): self = .written(sentTextId: sentTextId)
        case .usualDish: self = .usualDish
        }
    }
}
