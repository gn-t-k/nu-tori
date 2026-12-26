import { createServerOnlyKind } from "../../domain/sync-ledger/create-server-only-kind";
import type { RecordKind } from "../../domain/sync-ledger/record-kind";
import type { MealStore } from "../../meal/domain/meal-store";
import type { MealFeedback } from "./meal-feedback";
import type { MealFeedbackStore } from "./meal-feedback-store";

export const createMealFeedbackKind = (
  mealStore: MealStore,
  store: MealFeedbackStore,
): RecordKind<"meal_feedback", never, MealFeedback> =>
  createServerOnlyKind({
    name: "meal_feedback",
    whenGone: "deletion_mark",
    parent: {
      exists: (mealId) => mealStore.find(mealId) !== undefined,
      hasDeletion: mealStore.hasDeletion,
    },
    find: store.find,
  });
