public import Foundation

public enum MealWrite: PendingWriteBody {
    case create(Meal)
    case update(mealId: UUID, eatenAt: Date)
    case delete(mealId: UUID)

    public static var kindName: RecordKindName { MealSyncing.kindName }

    public var stored: Stored { Stored(self) }

    public init?(stored: Stored) {
        guard let write = stored.write() else { return nil }
        self = write
    }

    /// キーを足すときは、無くても読める形にする（`docs/agents/sync.md`「置き場の約束」）
    public enum Stored: Codable {
        case create(StoredMeal)
        case update(mealId: UUID, eatenAt: Date)
        case delete(mealId: UUID)

        init(_ write: MealWrite) {
            switch write {
            case .create(let meal): self = .create(StoredMeal(meal))
            case .update(let mealId, let eatenAt): self = .update(mealId: mealId, eatenAt: eatenAt)
            case .delete(let mealId): self = .delete(mealId: mealId)
            }
        }

        func write() -> MealWrite? {
            switch self {
            case .create(let stored): stored.meal().map { .create($0) }
            case .update(let mealId, let eatenAt): .update(mealId: mealId, eatenAt: eatenAt)
            case .delete(let mealId): .delete(mealId: mealId)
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

public typealias PendingMealWrite = Pending<MealWrite>
