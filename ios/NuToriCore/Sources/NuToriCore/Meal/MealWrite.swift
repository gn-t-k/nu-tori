public import Foundation
public import NuToriAPI

public enum MealWrite: PendingWriteBody {
    case create(Meal, sentText: SentText?)
    // 写しに振った ID と元の ID の対だけを持ち、写す中身は持たない（#1254）
    case createUsualDishMeal(Meal, dishes: [NewUsualDishMeal.DishCopy])
    case update(mealId: UUID, eatenAt: Date)
    case delete(mealId: UUID)
    case retryEstimation(mealId: UUID)

    public static var kindName: RecordKindName { MealSyncing.kindName }

    public var stored: Stored { Stored(self) }

    public init?(stored: Stored) {
        guard let write = stored.write() else { return nil }
        self = write
    }

    // キーを足すときは、無くても読める形にする（`docs/agents/sync.md`「置き場の約束」）
    public enum Stored: Codable {
        case create(StoredMeal, sentText: SentTextWrite.StoredSentText?)
        case createUsualDishMeal(StoredMeal, dishes: [StoredDishCopy])
        case update(mealId: UUID, eatenAt: Date)
        case delete(mealId: UUID)
        case retryEstimation(mealId: UUID)

        init(_ write: MealWrite) {
            switch write {
            case .create(let meal, let sentText):
                self = .create(
                    StoredMeal(meal), sentText: sentText.map(SentTextWrite.StoredSentText.init))
            case .createUsualDishMeal(let meal, let dishes):
                self = .createUsualDishMeal(
                    StoredMeal(meal), dishes: dishes.map(StoredDishCopy.init))
            case .update(let mealId, let eatenAt): self = .update(mealId: mealId, eatenAt: eatenAt)
            case .delete(let mealId): self = .delete(mealId: mealId)
            case .retryEstimation(let mealId): self = .retryEstimation(mealId: mealId)
            }
        }

        func write() -> MealWrite? {
            switch self {
            case .create(let stored, let sentText):
                stored.meal().map { .create($0, sentText: sentText?.sentText()) }
            case .createUsualDishMeal(let stored, let dishes):
                stored.meal().map { .createUsualDishMeal($0, dishes: dishes.map(\.dishCopy)) }
            case .update(let mealId, let eatenAt): .update(mealId: mealId, eatenAt: eatenAt)
            case .delete(let mealId): .delete(mealId: mealId)
            case .retryEstimation(let mealId): .retryEstimation(mealId: mealId)
            }
        }
    }

    public struct StoredMeal: Codable {
        let id: UUID
        let eatenAt: Date
        let eatenUtcOffsetSeconds: Int
        let sentAt: Date
        let sentTimeZoneIdentifier: String
        let entry: String
        let sentTextId: UUID?
        let photoIds: [UUID]

        init(_ meal: Meal) {
            id = meal.id
            eatenAt = meal.eatenAt
            eatenUtcOffsetSeconds = meal.eatenUtcOffsetSeconds
            sentAt = meal.sentAt
            sentTimeZoneIdentifier = meal.sentTimeZone.identifier
            entry = meal.entry.storedName
            sentTextId = meal.sentTextId
            photoIds = meal.photoIds
        }

        func meal() -> Meal? {
            guard let sentTimeZone = TimeZone(identifier: sentTimeZoneIdentifier),
                let mealEntry = Meal.Entry(storedName: entry, sentTextId: sentTextId)
            else {
                return nil
            }
            return Meal(
                id: id,
                eatenAt: eatenAt,
                eatenUtcOffsetSeconds: eatenUtcOffsetSeconds,
                sentAt: sentAt,
                sentTimeZone: sentTimeZone,
                entry: mealEntry,
                photoIds: photoIds
            )
        }
    }
}

extension MealWrite {
    public struct StoredDishCopy: Codable {
        let dishId: UUID
        let sourceDishId: UUID
        let ingredients: [StoredIngredientCopy]

        init(_ copy: NewUsualDishMeal.DishCopy) {
            dishId = copy.dishId
            sourceDishId = copy.sourceDishId
            ingredients = copy.ingredients.map(StoredIngredientCopy.init)
        }

        var dishCopy: NewUsualDishMeal.DishCopy {
            NewUsualDishMeal.DishCopy(
                dishId: dishId, sourceDishId: sourceDishId,
                ingredients: ingredients.map(\.ingredientCopy))
        }
    }

    public struct StoredIngredientCopy: Codable {
        let ingredientId: UUID
        let sourceIngredientId: UUID

        init(_ copy: NewUsualDishMeal.IngredientCopy) {
            ingredientId = copy.ingredientId
            sourceIngredientId = copy.sourceIngredientId
        }

        var ingredientCopy: NewUsualDishMeal.IngredientCopy {
            NewUsualDishMeal.IngredientCopy(
                ingredientId: ingredientId, sourceIngredientId: sourceIngredientId)
        }
    }
}

public typealias PendingMealWrite = Pending<MealWrite>
