import Foundation

struct MealWireCoding: RecordKindWriteWireCoding {
    let kind = Components.Schemas.RecordKindName.meal

    var writes: (any RecordKindWriteWireCoding)? { self }

    func change(_ form: SyncChange.WireForm, recordId: String, record: some Encodable)
        -> SyncChange?
    {
        switch form {
        case .value:
            (try? record.decoded(as: SyncChange.MealPayload.self).syncedMeal).map { .meal($0) }
        case .deletion: UUID(uuidString: recordId).map { .mealDeletion(mealId: $0) }
        case .absence: nil
        }
    }

    func wire(of write: SyncWrite) -> SyncWrite.Wire? {
        if case .createMeal(let writeId, let meal, let sentText) = write {
            return .init(
                recordId: meal.id,
                body: .createMeal(
                    .init(
                        id: writeId.canonicalString,
                        _type: .createMeal,
                        meal: .init(
                            id: meal.id.canonicalString,
                            eatenAt: meal.eatenAt.millisecondsSince1970,
                            eatenAtUtcOffsetSeconds: meal.eatenUtcOffsetSeconds,
                            sentAt: meal.sentAt.millisecondsSince1970,
                            sentTimeZone: meal.sentTimeZone.identifier,
                            entryMethod: meal.entryMethod.wireName,
                            photos: meal.photoIds.map { .init(id: $0.canonicalString) }
                        ),
                        sentText: sentText.map {
                            .init(id: $0.id.canonicalString, body: $0.body)
                        },
                        showsPhotoConversations: true
                    )
                ))
        }
        if case .createUsualDishMeal(let writeId, let meal) = write {
            return .init(
                recordId: meal.id,
                body: .createUsualDishMeal(
                    .init(
                        id: writeId.canonicalString,
                        _type: .createUsualDishMeal,
                        meal: .init(
                            id: meal.id.canonicalString,
                            eatenAt: meal.eatenAt.millisecondsSince1970,
                            eatenAtUtcOffsetSeconds: meal.eatenUtcOffsetSeconds,
                            sentAt: meal.sentAt.millisecondsSince1970,
                            sentTimeZone: meal.sentTimeZone.identifier
                        ),
                        dishes: meal.dishes.map { dish in
                            .init(
                                dishId: dish.dishId.canonicalString,
                                sourceDishId: dish.sourceDishId.canonicalString,
                                ingredients: dish.ingredients.map {
                                    .init(
                                        ingredientId: $0.ingredientId.canonicalString,
                                        sourceIngredientId: $0.sourceIngredientId.canonicalString)
                                })
                        }
                    )
                ))
        }
        if case .updateMeal(let writeId, let mealId, let eatenAt) = write {
            return .init(
                recordId: mealId,
                body: .updateMeal(
                    .init(
                        id: writeId.canonicalString, _type: .updateMeal,
                        mealId: mealId.canonicalString, eatenAt: eatenAt.millisecondsSince1970)))
        }
        if case .deleteMeal(let writeId, let mealId) = write {
            return .init(
                recordId: mealId,
                body: .deleteMeal(
                    .init(
                        id: writeId.canonicalString, _type: .deleteMeal,
                        mealId: mealId.canonicalString)))
        }
        if case .retryMealEstimation(let writeId, let mealId) = write {
            return .init(
                recordId: mealId,
                body: .retryMealEstimation(
                    .init(
                        id: writeId.canonicalString, _type: .retryMealEstimation,
                        mealId: mealId.canonicalString)))
        }
        return nil
    }

    #if DEBUG
        func wire(of change: SyncChange) -> SyncChange.Wire? {
            if case .meal(let meal) = change {
                return .value(id: meal.id, record: SyncChange.MealPayload(meal))
            }
            if case .mealDeletion(let mealId) = change {
                return .deletion(id: mealId)
            }
            return nil
        }

        func sentWrite(_ wire: Components.Schemas.SyncWrite) throws -> SyncWrite? {
            if case .createMeal(let write) = wire {
                let meal = write.meal
                let sentText = try write.sentText.map {
                    SyncedSentText(
                        id: try uuid($0.id), body: $0.body,
                        sentAt: Date(millisecondsSince1970: meal.sentAt),
                        timeZone: try knownTimeZone(meal.sentTimeZone), photoIds: [])
                }
                guard
                    let entryMethod = SyncedMeal.EntryMethod(
                        wireName: meal.entryMethod, sentTextId: sentText?.id)
                else {
                    throw SentSyncWrites.MalformedBodyError(reason: "知らない入口 \(meal.entryMethod)")
                }
                return .createMeal(
                    writeId: try uuid(write.id),
                    meal: SyncedMeal(
                        id: try uuid(meal.id),
                        eatenAt: Date(millisecondsSince1970: meal.eatenAt),
                        eatenUtcOffsetSeconds: meal.eatenAtUtcOffsetSeconds,
                        sentAt: Date(millisecondsSince1970: meal.sentAt),
                        sentTimeZone: try knownTimeZone(meal.sentTimeZone),
                        entryMethod: entryMethod,
                        photoIds: try meal.photos.map { try uuid($0.id) }
                    ),
                    sentText: sentText)
            }
            if case .createUsualDishMeal(let write) = wire {
                let meal = write.meal
                return .createUsualDishMeal(
                    writeId: try uuid(write.id),
                    meal: NewUsualDishMeal(
                        id: try uuid(meal.id),
                        eatenAt: Date(millisecondsSince1970: meal.eatenAt),
                        eatenUtcOffsetSeconds: meal.eatenAtUtcOffsetSeconds,
                        sentAt: Date(millisecondsSince1970: meal.sentAt),
                        sentTimeZone: try knownTimeZone(meal.sentTimeZone),
                        dishes: try write.dishes.map { dish in
                            NewUsualDishMeal.DishCopy(
                                dishId: try uuid(dish.dishId),
                                sourceDishId: try uuid(dish.sourceDishId),
                                ingredients: try dish.ingredients.map {
                                    NewUsualDishMeal.IngredientCopy(
                                        ingredientId: try uuid($0.ingredientId),
                                        sourceIngredientId: try uuid($0.sourceIngredientId))
                                })
                        }))
            }
            if case .updateMeal(let write) = wire {
                return .updateMeal(
                    writeId: try uuid(write.id), mealId: try uuid(write.mealId),
                    eatenAt: Date(millisecondsSince1970: write.eatenAt))
            }
            if case .deleteMeal(let write) = wire {
                return .deleteMeal(writeId: try uuid(write.id), mealId: try uuid(write.mealId))
            }
            if case .retryMealEstimation(let write) = wire {
                return .retryMealEstimation(
                    writeId: try uuid(write.id), mealId: try uuid(write.mealId))
            }
            return nil
        }
    #endif
}

extension SyncChange {
    struct MealPayload: Decodable {
        let id: String
        let eatenAt: Int
        let eatenAtUtcOffsetSeconds: Int
        let sentAt: Int
        let sentTimeZone: String
        let entryMethod: String
        let sentTextId: String?
        let photos: [Photo]

        struct Photo: Decodable {
            let id: String
        }

        var syncedMeal: SyncedMeal? {
            let sentTextUUID = sentTextId.flatMap(UUID.init(uuidString:))
            guard let id = UUID(uuidString: id),
                let sentTimeZone = TimeZone(identifier: sentTimeZone),
                sentTextId == nil || sentTextUUID != nil,
                let entryMethod = SyncedMeal.EntryMethod(
                    wireName: entryMethod, sentTextId: sentTextUUID)
            else {
                return nil
            }
            let photoIds = photos.compactMap { UUID(uuidString: $0.id) }
            guard photoIds.count == photos.count else { return nil }
            return SyncedMeal(
                id: id,
                eatenAt: Date(millisecondsSince1970: eatenAt),
                eatenUtcOffsetSeconds: eatenAtUtcOffsetSeconds,
                sentAt: Date(millisecondsSince1970: sentAt),
                sentTimeZone: sentTimeZone,
                entryMethod: entryMethod,
                photoIds: photoIds
            )
        }
    }
}

#if DEBUG
    extension SyncChange.MealPayload: Encodable {
        fileprivate init(_ meal: SyncedMeal) {
            self.init(
                id: meal.id.canonicalString,
                eatenAt: meal.eatenAt.millisecondsSince1970,
                eatenAtUtcOffsetSeconds: meal.eatenUtcOffsetSeconds,
                sentAt: meal.sentAt.millisecondsSince1970,
                sentTimeZone: meal.sentTimeZone.identifier,
                entryMethod: meal.entryMethod.wireName,
                sentTextId: meal.entryMethod.sentTextId?.canonicalString,
                photos: meal.photoIds.map { .init(id: $0.canonicalString) }
            )
        }
    }
    extension SyncChange.MealPayload.Photo: Encodable {}
#endif
