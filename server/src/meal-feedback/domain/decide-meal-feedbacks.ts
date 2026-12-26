import type { RecordChangeWriter } from "../../domain/record-change-writer";
import { generateRecordId } from "../../domain/record-id";
import type { Meal } from "../../meal/domain/meal";
import { decideMealFeedback, type DecidedMealFeedback } from "./decide-meal-feedback";
import { findMealsAwaitingFeedback } from "./find-meals-awaiting-feedback";
import type { MealFeedbackRequest } from "./meal-feedback-request";
import type { MealFeedbackSource } from "./meal-feedback-source";
import { readMealFeedbackSource } from "./read-meal-feedback-source";

export type DecidedWriting = {
  source: MealFeedbackSource;
  request: MealFeedbackRequest;
  decidedAt: Date;
};

// 提供元を呼ぶ前に決めたことを書く。途中で止まっても、同じ食事を二度と呼ばない
export const decideMealFeedbacks = (
  writeRecordChanges: RecordChangeWriter,
  stores: Parameters<typeof findMealsAwaitingFeedback>[0] &
    Parameters<typeof readMealFeedbackSource>[0],
  now: Date,
): { writings: DecidedWriting[]; errors: unknown[] } =>
  writeRecordChanges(() => {
    const decisions = findMealsAwaitingFeedback(stores, now).map(({ meal }) => {
      const { writing, error } = tryDecide(stores, meal, now);
      stores.mealFeedback.insertDecision({
        mealId: meal.id,
        decidedAt: now,
        chosen:
          writing === undefined
            ? undefined
            : {
                topic: writing.request.topic,
                nutrient: writing.nutrient,
                suggestionReason: writing.suggestionReason,
              },
      });
      if (writing !== undefined) {
        stores.mealFeedback.insertCall({ id: generateRecordId(), startedAt: now });
      }
      return { writing, error };
    });
    return {
      writings: decisions.flatMap(({ writing }) => (writing === undefined ? [] : [writing])),
      errors: decisions.flatMap(({ error }) => (error === undefined ? [] : [error])),
    };
  });

// 決め損ねた食事を待ちに残すと、アラームが同じ食事で回り続ける
const tryDecide = (
  stores: Parameters<typeof readMealFeedbackSource>[0],
  meal: Meal,
  now: Date,
): { writing: (DecidedWriting & DecidedMealFeedback) | undefined; error: unknown } => {
  try {
    const source = readMealFeedbackSource(stores, meal, now);
    const decided = decideMealFeedback(source);
    return {
      writing: decided === undefined ? undefined : { ...decided, source, decidedAt: now },
      error: undefined,
    };
  } catch (error) {
    return { writing: undefined, error };
  }
};
