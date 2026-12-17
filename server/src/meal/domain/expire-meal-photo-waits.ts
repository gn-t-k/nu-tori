import type { RecordChangeWriter } from "../../domain/record-change-writer";
import { computeMealPhotoWaitExpiryAt } from "./compute-meal-photo-wait-expiry-at";
import type { MealPhotoStore } from "./meal-photo-store";

export const expireMealPhotoWaits = (
  writeRecordChanges: RecordChangeWriter,
  store: MealPhotoStore,
  now: Date,
): void => {
  writeRecordChanges(({ addChange }) => {
    for (const { mealId, receivedAt } of store.findMealsAwaitingPhotos()) {
      if (computeMealPhotoWaitExpiryAt(receivedAt) <= now) {
        store.insertPhotoWaitExpiration(mealId);
        addChange({ recordType: "meal_estimation_status", recordId: mealId });
      }
    }
  });
};
