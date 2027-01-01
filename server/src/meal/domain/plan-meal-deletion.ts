import { closeMealCorrectionUndo } from "../../ai-utterance/domain/close-meal-correction-undo";
import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import type { WriteReceiptId } from "../../domain/sync-ledger/create-sync-ledger";
import type { UsageEvent } from "../../domain/usage-event";
import { deleteDishes } from "../../dish/domain/delete-dishes";
import { computeTargetDeletedEstimationEvents } from "../../estimation/domain/compute-target-deleted-estimation-events";

export type MealDeletionStores = Pick<
  RecordKindStores,
  | "amountQuestion"
  | "correctedDishSnapshot"
  | "meal"
  | "mealFeedback"
  | "dish"
  | "dishEstimationStatus"
  | "ingredient"
  | "estimation"
  | "mealEstimationStatus"
  | "photoConversation"
>;

export type MealDeletionChangeType =
  | "ai_utterance"
  | "amount_question"
  | "meal_estimation_status"
  | "meal_feedback"
  | "dish"
  | "ingredient"
  | "dish_estimation_status";

export type MealDeletionPlan = {
  addedChanges: RecordChangeTarget<MealDeletionChangeType>[];
  usageEvents: UsageEvent[];
  commit: (
    receiptId: WriteReceiptId,
    addChange: (change: RecordChangeTarget<"ai_utterance">) => void,
    insertDeletion: () => void,
  ) => void;
};

export const planMealDeletion = (
  stores: MealDeletionStores,
  mealId: RecordId,
  deletedAt: Date,
): MealDeletionPlan => {
  const meal = stores.meal.find(mealId);
  const dishIds = stores.dish.findIdsOfMeal(mealId);
  const ingredientIds = stores.ingredient.findIdsOfMeal(mealId);
  const scheduledDishIds = dishIds.filter(
    (dishId) => stores.dishEstimationStatus.findSchedulesOfDish(dishId).length > 0,
  );
  return {
    addedChanges: [
      { recordType: "meal_estimation_status", recordId: mealId },
      ...(stores.mealFeedback.find(mealId) === undefined
        ? []
        : [{ recordType: "meal_feedback" as const, recordId: mealId }]),
      ...(stores.amountQuestion.find(mealId) === undefined
        ? []
        : [{ recordType: "amount_question" as const, recordId: mealId }]),
      ...dishIds.map((recordId) => ({ recordType: "dish" as const, recordId })),
      ...ingredientIds.map((recordId) => ({ recordType: "ingredient" as const, recordId })),
      ...scheduledDishIds.map((recordId) => ({
        recordType: "dish_estimation_status" as const,
        recordId,
      })),
    ],
    usageEvents: [
      ...computeTargetDeletedEstimationEvents(
        stores,
        { type: "meal", mealId },
        "meal_deleted",
        deletedAt,
      ),
      ...scheduledDishIds.flatMap((dishId) =>
        computeTargetDeletedEstimationEvents(
          stores,
          { type: "dish", dishId, mealId },
          "meal_deleted",
          deletedAt,
        ),
      ),
    ],
    // #332 の「消す順」: 料理ごとの中身、食事の時刻の修正、食事の削除の印、食事の順
    commit: (receiptId, addChange, insertDeletion) => {
      closeMealCorrectionUndo(stores, { type: "meal", mealId }, addChange);
      deleteDishes(stores, { dishIds, ingredientIds }, receiptId);
      stores.meal.removeCorrections(mealId);
      insertDeletion();
      if (meal !== undefined) {
        stores.meal.insertPhotoDeletions(
          meal.photoIds.filter((photoId) => !stores.photoConversation.hasPhoto(photoId)),
          receiptId,
        );
        stores.meal.remove(mealId);
      }
    },
  };
};
