import { type DishDeletionStores, planDishDeletion } from "../../dish/domain/plan-dish-deletion";
import { dishAwaitsReestimation } from "../../dish-estimation-status/domain/dish-awaits-reestimation";
import { readDishEstimationStatus } from "../../dish-estimation-status/domain/read-dish-estimation-status";
import { findRetryAvailabilityChanges } from "../../meal-estimation-status/domain/find-retry-availability-changes";
import { generateRecordId } from "../../domain/record-id";
import type { AppliedWriteReceiptId } from "../../domain/sync-ledger/create-sync-ledger";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import type { UsageEvent } from "../../domain/usage-event";
import type { CorrectedDishSnapshot } from "./corrected-dish-snapshot";

export type CorrectedDishRestorationStores = DishDeletionStores;

export type RestoredRecordType =
  | "dish"
  | "ingredient"
  | "dish_estimation_status"
  | "meal_estimation_status";

export const planCorrectedDishRestoration = (
  stores: CorrectedDishRestorationStores,
  snapshot: CorrectedDishSnapshot,
  restoredAt: Date,
):
  | {
      addedChanges: RecordChangeTarget<RestoredRecordType>[];
      usageEvents: UsageEvent[];
      commit: (receiptId: AppliedWriteReceiptId) => void;
    }
  | undefined => {
  if (wasEditedAfterCorrection(stores, snapshot)) {
    return undefined;
  }
  const { dish, afterCorrection } = snapshot;
  const deletion =
    afterCorrection.state === "remaining"
      ? planDishDeletion(stores, dish.id, restoredAt)
      : undefined;
  const dishId = generateRecordId();
  const ingredients = snapshot.ingredients.map((ingredient) => ({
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
    commit: (receiptId) => {
      deletion?.commit(receiptId);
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

// 名前の直しで始まった推定し直しは、使う人の編集に数えない
const wasEditedAfterCorrection = (
  stores: CorrectedDishRestorationStores,
  { dish: { id: dishId }, afterCorrection }: CorrectedDishSnapshot,
): boolean =>
  afterCorrection.state === "remaining" &&
  (stores.dish.countEdits(dishId) !== afterCorrection.editCount ||
    (dishAwaitsReestimation(stores.dishEstimationStatus, dishId) &&
      readDishEstimationStatus(stores.dishEstimationStatus, dishId)?.ingredientAddition !==
        undefined));
