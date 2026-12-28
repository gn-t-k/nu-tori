import { type DishDeletionStores, planDishDeletion } from "../../dish/domain/plan-dish-deletion";
import { findRetryAvailabilityChanges } from "../../meal-estimation-status/domain/find-retry-availability-changes";
import { generateRecordId } from "../../domain/record-id";
import type { AppliedWriteReceiptId } from "../../domain/sync-ledger/create-sync-ledger";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import type { UsageEvent } from "../../domain/usage-event";
import type { CorrectedDishSnapshot } from "./corrected-dish-snapshot";

export type CorrectedDishRestorationStores = DishDeletionStores;

export type RestoredRecordType =
  | "ai_utterance"
  | "dish"
  | "ingredient"
  | "dish_estimation_status"
  | "meal_estimation_status";

export const planCorrectedDishRestoration = (
  stores: CorrectedDishRestorationStores,
  { dish, ingredients: snapshotIngredients }: CorrectedDishSnapshot,
  restoredAt: Date,
): {
  addedChanges: RecordChangeTarget<RestoredRecordType>[];
  usageEvents: UsageEvent[];
  commit: (
    receiptId: AppliedWriteReceiptId,
    addChange: (change: RecordChangeTarget<RestoredRecordType>) => void,
  ) => void;
} => {
  const deletion = stores.dish.exists(dish.id)
    ? planDishDeletion(stores, dish.id, restoredAt)
    : undefined;
  const dishId = generateRecordId();
  const ingredients = snapshotIngredients.map((ingredient) => ({
    ...ingredient,
    dishId,
    id: generateRecordId(),
    sourceIngredientId: ingredient.id,
  }));
  return {
    addedChanges: [
      ...(deletion === undefined ? [] : [{ recordType: "dish" as const, recordId: dish.id }]),
      ...(deletion?.addedChanges ?? []),
      { recordType: "dish", recordId: dishId },
      ...ingredients.map(({ id }) => ({ recordType: "ingredient" as const, recordId: id })),
      ...findRetryAvailabilityChanges(stores, dish.mealId),
    ],
    usageEvents: deletion?.usageEvents ?? [],
    commit: (receiptId, addChange) => {
      deletion?.commit(receiptId, addChange);
      stores.dish.insertCopy(receiptId, { ...dish, id: dishId, sourceDishId: dish.id });
      for (const { addedByUser, sourceIngredientId, ...ingredient } of ingredients) {
        if (addedByUser) {
          stores.ingredient.insertAdded(ingredient);
        } else {
          stores.ingredient.insertCopy({ ...ingredient, sourceIngredientId });
        }
      }
    },
  };
};
