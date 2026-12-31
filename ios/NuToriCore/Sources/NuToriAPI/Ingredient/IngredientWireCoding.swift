import Foundation

struct IngredientWireCoding: RecordKindWriteWireCoding {
    let kind = Components.Schemas.RecordKindName.ingredient

    var writes: (any RecordKindWriteWireCoding)? { self }

    func change(_ form: SyncChange.WireForm, recordId: String, record: some Encodable)
        -> SyncChange?
    {
        switch form {
        case .value:
            (try? record.decoded(as: SyncChange.IngredientPayload.self).syncedIngredient)
                .map { .ingredient($0) }
        case .deletion: UUID(uuidString: recordId).map { .ingredientDeletion(ingredientId: $0) }
        case .absence: nil
        }
    }

    func wire(of write: SyncWrite) -> SyncWrite.Wire? {
        if case .updateIngredient(let writeId, let ingredientId, let quantity) = write {
            return .init(
                recordId: ingredientId,
                body: .updateIngredient(
                    .init(
                        id: writeId.canonicalString,
                        _type: .updateIngredient,
                        ingredientId: ingredientId.canonicalString,
                        quantity: quantity
                    )
                ))
        }
        if case .enterIngredient(let writeId, let ingredient) = write {
            return .init(
                recordId: ingredient.id,
                body: .enterIngredient(
                    .init(
                        id: writeId.canonicalString,
                        _type: .enterIngredient,
                        ingredientId: ingredient.id.canonicalString,
                        dishId: ingredient.dishId.canonicalString,
                        name: ingredient.name,
                        quantity: ingredient.quantity,
                        unit: ingredient.unit,
                        nutrients: .init(additionalProperties: ingredient.nutrients),
                        positionInDish: ingredient.positionInDish,
                        replacedIngredientIds: ingredient.replacedIngredientIds.map(
                            \.canonicalString)
                    )
                ))
        }
        if case .deleteIngredient(let writeId, let ingredientId) = write {
            return .init(
                recordId: ingredientId,
                body: .deleteIngredient(
                    .init(
                        id: writeId.canonicalString, _type: .deleteIngredient,
                        ingredientId: ingredientId.canonicalString)))
        }
        return nil
    }

    #if DEBUG
        func wire(of change: SyncChange) -> SyncChange.Wire? {
            if case .ingredient(let ingredient) = change {
                return .value(id: ingredient.id, record: SyncChange.IngredientPayload(ingredient))
            }
            if case .ingredientDeletion(let ingredientId) = change {
                return .deletion(id: ingredientId)
            }
            return nil
        }

        func sentWrite(_ wire: Components.Schemas.SyncWrite) throws -> SyncWrite? {
            if case .updateIngredient(let write) = wire {
                return .updateIngredient(
                    writeId: try uuid(write.id),
                    ingredientId: try uuid(write.ingredientId),
                    quantity: write.quantity)
            }
            if case .enterIngredient(let write) = wire {
                return .enterIngredient(
                    writeId: try uuid(write.id),
                    ingredient: NewIngredient(
                        id: try uuid(write.ingredientId),
                        dishId: try uuid(write.dishId),
                        name: write.name,
                        quantity: write.quantity,
                        unit: write.unit,
                        nutrients: write.nutrients.additionalProperties,
                        positionInDish: write.positionInDish,
                        replacedIngredientIds: try write.replacedIngredientIds.map { try uuid($0) }
                    ))
            }
            if case .deleteIngredient(let write) = wire {
                return .deleteIngredient(
                    writeId: try uuid(write.id), ingredientId: try uuid(write.ingredientId))
            }
            return nil
        }
    #endif
}

extension SyncChange {
    struct IngredientPayload: Decodable {
        let id: String
        let dishId: String
        let name: String
        let quantity: Double
        let quantitySource: String
        let unit: String
        let edibleGramsPerUnit: Double
        let positionInDish: Int
        let nutrientSource: NutrientSourcePayload
        let nutrients: [String: Double]
        let addedByUser: Bool?
        let nutrientsEntered: Bool?
        let publishedBy: PublishedByPayload?

        struct PublishedByPayload: Decodable {
            let shop: String
            let url: String
            let checkedAt: Int

            var shopPublication: SyncedIngredient.ShopPublication? {
                URL(string: url).map {
                    .init(
                        shop: shop, tableURL: $0, checkedAt: Date(millisecondsSince1970: checkedAt))
                }
            }
        }

        struct NutrientSourcePayload: Decodable {
            let type: String
            let labelBasisGrams: Double?
            let foodNumber: String?

            func syncedSource(
                entered: Bool, publication: SyncedIngredient.ShopPublication?
            ) -> SyncedIngredient.NutrientSource? {
                switch type {
                case "nutrition_label":
                    labelBasisGrams.map { basisGrams in
                        if entered {
                            .entered(basisGrams: basisGrams)
                        } else if let publication {
                            .shopPublished(basisGrams: basisGrams, publication: publication)
                        } else {
                            .nutritionLabel(basisGrams: basisGrams)
                        }
                    }
                case "food_composition":
                    foodNumber.map { .foodComposition(foodNumber: $0) }
                case "estimated":
                    .estimated
                // swiftlint:disable:next no_default_in_switch - サーバーの名前は文字列で、知らない値が来る
                default:
                    nil
                }
            }
        }

        var syncedIngredient: SyncedIngredient? {
            guard let id = UUID(uuidString: id), let dishId = UUID(uuidString: dishId),
                let source = nutrientSource.syncedSource(
                    entered: nutrientsEntered == true, publication: publishedBy?.shopPublication),
                let quantitySource = SyncedQuantitySource(rawValue: quantitySource)
            else {
                return nil
            }
            return SyncedIngredient(
                id: id, dishId: dishId, name: name, quantity: quantity,
                quantitySource: quantitySource, unit: unit,
                edibleGramsPerUnit: edibleGramsPerUnit, positionInDish: positionInDish,
                nutrientSource: source, nutrients: nutrients, addedByUser: addedByUser == true)
        }
    }
}

#if DEBUG
    extension SyncChange.IngredientPayload: Encodable {
        fileprivate init(_ ingredient: SyncedIngredient) {
            let source: NutrientSourcePayload =
                switch ingredient.nutrientSource {
                case .nutritionLabel(let basisGrams):
                    .init(type: "nutrition_label", labelBasisGrams: basisGrams, foodNumber: nil)
                case .entered(let basisGrams), .shopPublished(let basisGrams, _):
                    .init(type: "nutrition_label", labelBasisGrams: basisGrams, foodNumber: nil)
                case .foodComposition(let foodNumber):
                    .init(type: "food_composition", labelBasisGrams: nil, foodNumber: foodNumber)
                case .estimated:
                    .init(type: "estimated", labelBasisGrams: nil, foodNumber: nil)
                }
            let nutrientsEntered: Bool? =
                if case .entered = ingredient.nutrientSource { true } else { nil }
            let publishedBy: PublishedByPayload? =
                if case .shopPublished(_, let publication) = ingredient.nutrientSource {
                    .init(
                        shop: publication.shop, url: publication.tableURL.absoluteString,
                        checkedAt: publication.checkedAt.millisecondsSince1970)
                } else {
                    nil
                }
            self.init(
                id: ingredient.id.canonicalString, dishId: ingredient.dishId.canonicalString,
                name: ingredient.name, quantity: ingredient.quantity,
                quantitySource: ingredient.quantitySource.rawValue, unit: ingredient.unit,
                edibleGramsPerUnit: ingredient.edibleGramsPerUnit,
                positionInDish: ingredient.positionInDish, nutrientSource: source,
                nutrients: ingredient.nutrients, addedByUser: ingredient.addedByUser ? true : nil,
                nutrientsEntered: nutrientsEntered, publishedBy: publishedBy)
        }
    }
    extension SyncChange.IngredientPayload.NutrientSourcePayload: Encodable {}
    extension SyncChange.IngredientPayload.PublishedByPayload: Encodable {}
#endif
