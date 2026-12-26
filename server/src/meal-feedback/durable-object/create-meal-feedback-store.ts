import { eq } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { MealFeedbackStore } from "../domain/meal-feedback-store";
import { mealFeedbackTables } from "./meal-feedback-tables";

const { mealFeedbacks, mealFeedbackSettingQuestions } = mealFeedbackTables;

export const createMealFeedbackStore = (db: DrizzleSqliteDODatabase): MealFeedbackStore => ({
  find: (mealId) => {
    const row = db
      .select({ body: mealFeedbacks.body, askedMealId: mealFeedbackSettingQuestions.mealId })
      .from(mealFeedbacks)
      .leftJoin(
        mealFeedbackSettingQuestions,
        eq(mealFeedbackSettingQuestions.mealId, mealFeedbacks.mealId),
      )
      .where(eq(mealFeedbacks.mealId, mealId))
      .get();
    return row === undefined
      ? undefined
      : { body: row.body, asksSetting: row.askedMealId !== null };
  },
});
