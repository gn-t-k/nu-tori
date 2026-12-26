import type { RecordChangeWriter } from "../../domain/record-change-writer";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import type { Meal } from "../../meal/domain/meal";
import { decideMealFeedback, type DecidedMealFeedback } from "./decide-meal-feedback";
import { findMealsAwaitingFeedback } from "./find-meals-awaiting-feedback";
import type { MealFeedbackRequest } from "./meal-feedback-request";
import { readMealFeedbackSource } from "./read-meal-feedback-source";

// 提供元を呼ぶ前に決めたことを書く。途中で止まっても、同じ食事を二度と呼ばない
export const decideMealFeedbacks = (
  writeRecordChanges: RecordChangeWriter,
  stores: Parameters<typeof findMealsAwaitingFeedback>[0] &
    Parameters<typeof readMealFeedbackSource>[0],
  now: Date,
): { writings: { mealId: RecordId; request: MealFeedbackRequest }[]; errors: unknown[] } =>
  writeRecordChanges(() => {
    const decisions = findMealsAwaitingFeedback(stores, now).map(({ meal }) => {
      const { decided, error } = tryDecide(stores, meal, now);
      stores.mealFeedback.insertDecision({
        mealId: meal.id,
        decidedAt: now,
        chosen:
          decided === undefined
            ? undefined
            : {
                topic: decided.request.topic,
                nutrient: decided.nutrient,
                suggestionReason: decided.suggestionReason,
              },
      });
      if (decided !== undefined) {
        stores.mealFeedback.insertCall({ id: generateRecordId(), startedAt: now });
      }
      return { mealId: meal.id, request: decided?.request, error };
    });
    return {
      writings: decisions.flatMap(({ mealId, request }) =>
        request === undefined ? [] : [{ mealId, request }],
      ),
      errors: decisions.flatMap(({ error }) => (error === undefined ? [] : [error])),
    };
  });

// 決め損ねた食事も出さないと決めて、待ちから外す。残すと、アラームが同じ食事で回り続ける
const tryDecide = (
  stores: Parameters<typeof readMealFeedbackSource>[0],
  meal: Meal,
  now: Date,
): { decided: DecidedMealFeedback | undefined; error: unknown } => {
  try {
    return {
      decided: decideMealFeedback(readMealFeedbackSource(stores, meal, now)),
      error: undefined,
    };
  } catch (error) {
    return { decided: undefined, error };
  }
};
