import Foundation
import Testing

@testable import NuToriAPI

extension FakeSyncServerTests {
    @Suite("材料を足した料理の名前を直したとき")
    struct RenamedWithAddedIngredient {
        static func pulledAfterRename(others: [SyncedIngredient]) async throws -> [SyncChange] {
            let dish = try SyncedDish.fixture(mealId: try SyncedMeal.fixture().id)
            let egg = SyncedIngredient(
                id: porkId, dishId: dish.id, name: "ゆで卵", quantity: 1,
                quantitySource: .corrected, unit: "個", edibleGramsPerUnit: 1, positionInDish: 1,
                nutrientSource: .entered(basisGrams: 1), nutrients: ["energy_kcal": 76],
                addedByUser: true)
            let client = FakeSyncServerTests.client(
                .init(
                    records: [.dish(dish), .ingredient(egg)] + others.map { .ingredient($0) },
                    startedOn: FakeSyncServerTests.startedOn))
            _ = try await client.pullSyncChanges(afterSequence: 0, clientState: .fixture())
            _ = try await client.pushSyncWrites(
                [
                    .updateDish(
                        writeId: UUID(),
                        correction: DishCorrection(id: dish.id, name: "カツ丼", quantity: nil))
                ], isFinalBatch: true, clientState: .fixture())
            _ = try await client.pullSyncChanges(
                afterSequence: 2 + others.count, clientState: .fixture())
            guard
                case .pulled(let page) = try await client.pullSyncChanges(
                    afterSequence: 2 + others.count, clientState: .fixture())
            else { return [] }
            return page.changes
        }

        @Test("推定した材料があれば推定し直し、足した材料は消さないこと")
        func keepsAddedIngredient() async throws {
            let dishId = try SyncedDish.fixture(mealId: try SyncedMeal.fixture().id).id
            let changes = try await Self.pulledAfterRename(others: [
                FakeSyncServerTests.ingredient(riceId, dishId: dishId, name: "ご飯", quantity: 200)
            ])

            #expect(changes.contains(.ingredientDeletion(ingredientId: riceId)))
            #expect(!changes.contains(.ingredientDeletion(ingredientId: porkId)))
        }

        @Test("足した材料だけなら、推定し直さないこと")
        func doesNotReestimate() async throws {
            let changes = try await Self.pulledAfterRename(others: [])

            #expect(changes.count == 1)
            #expect(
                changes.allSatisfy {
                    if case .dish(let dish) = $0 { dish.name == "カツ丼" } else { false }
                })
        }
    }
}
