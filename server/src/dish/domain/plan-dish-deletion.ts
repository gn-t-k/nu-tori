import { closeMealCorrectionUndo } from "../../ai-utterance/domain/close-meal-correction-undo";
import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { WriteReceiptId } from "../../domain/sync-ledger/create-sync-ledger";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import type { UsageEvent } from "../../domain/usage-event";
import { computeTargetDeletedEstimationEvents } from "../../estimation/domain/compute-target-deleted-estimation-events";
import { findRetryAvailabilityChanges } from "../../meal-estimation-status/domain/find-retry-availability-changes";
import { computeReestimatedDishEditedEvents } from "./compute-reestimated-dish-edited-events";
import { deleteDishes } from "./delete-dishes";

export type DishDeletionStores = Pick<
  RecordKindStores,
  | "dish"
  | "meal"
  | "dishEstimationStatus"
  | "mealEstimationStatus"
  | "ingredient"
  | "estimation"
  | "estimationSchedule"
  | "correctedDishSnapshot"
>;

export const planDishDeletion = (
  stores: DishDeletionStores,
  dishId: RecordId,
  deletedAt: Date,
): {
  addedChanges: RecordChangeTarget<
    "ingredient" | "dish_estimation_status" | "meal_estimation_status"
  >[];
  usageEvents: UsageEvent[];
  commit: (
    receiptId: WriteReceiptId,
    addChange: (change: RecordChangeTarget<"ai_utterance">) => void,
  ) => void;
} => {
  const dish = stores.dish.find(dishId);
  const ingredientIds = stores.ingredient.findIdsOfDish(dishId);
  const hasSchedule = stores.dishEstimationStatus.findSchedulesOfDish(dishId).length > 0;
  return {
    addedChanges: [
      ...ingredientIds.map((recordId) => ({ recordType: "ingredient" as const, recordId })),
      ...(hasSchedule ? [{ recordType: "dish_estimation_status" as const, recordId: dishId }] : []),
      ...(dish === undefined ? [] : findRetryAvailabilityChanges(stores, dish.mealId)),
    ],
    usageEvents:
      dish === undefined
        ? []
        : [
            ...computeTargetDeletedEstimationEvents(
              stores,
              { type: "dish", dishId, mealId: dish.mealId },
              "dish_deleted",
              deletedAt,
            ),
            ...computeReestimatedDishEditedEvents(stores.dish, dishId, "deleted", deletedAt),
          ],
    commit: (receiptId, addChange) => {
      deleteDishes(stores, { dishIds: [dishId], ingredientIds }, receiptId);
      closeMealCorrectionUndo(stores, { type: "dish", dishId }, addChange);
    },
  };
};
