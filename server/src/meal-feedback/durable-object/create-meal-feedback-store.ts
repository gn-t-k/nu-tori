import { asc, count, eq, gt, gte } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { MealFeedbackStore } from "../domain/meal-feedback-store";
import { mealFeedbackTables } from "./meal-feedback-tables";

const {
  mealFeedbackDecisions,
  mealFeedbackTopics,
  mealFeedbackTopicNutrients,
  mealFeedbackSuggestions,
  mealFeedbacks,
  mealFeedbackCalls,
  mealFeedbackSettingQuestions,
} = mealFeedbackTables;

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
  hasDecision: (mealId) =>
    db
      .select({ mealId: mealFeedbackDecisions.mealId })
      .from(mealFeedbackDecisions)
      .where(eq(mealFeedbackDecisions.mealId, mealId))
      .get() !== undefined,
  findDecidedSince: (from) =>
    db
      .select({
        decidedAt: mealFeedbackDecisions.decidedAt,
        topic: mealFeedbackTopics.topic,
        nutrient: mealFeedbackTopicNutrients.nutrient,
        suggestionReason: mealFeedbackSuggestions.reason,
        body: mealFeedbacks.body,
      })
      .from(mealFeedbackDecisions)
      .innerJoin(mealFeedbackTopics, eq(mealFeedbackTopics.mealId, mealFeedbackDecisions.mealId))
      .innerJoin(mealFeedbacks, eq(mealFeedbacks.mealId, mealFeedbackDecisions.mealId))
      .leftJoin(
        mealFeedbackTopicNutrients,
        eq(mealFeedbackTopicNutrients.mealId, mealFeedbackDecisions.mealId),
      )
      .leftJoin(
        mealFeedbackSuggestions,
        eq(mealFeedbackSuggestions.mealId, mealFeedbackDecisions.mealId),
      )
      .where(gte(mealFeedbackDecisions.decidedAt, from))
      .orderBy(asc(mealFeedbackDecisions.decidedAt), asc(mealFeedbackDecisions.mealId))
      .all()
      .map(({ nutrient, suggestionReason, ...row }) => ({
        ...row,
        nutrient: nutrient ?? undefined,
        suggestionReason: suggestionReason ?? undefined,
      })),
  findWrittenSince: (from) =>
    db.select().from(mealFeedbacks).where(gte(mealFeedbacks.writtenAt, from)).all(),
  countCallsAfter: (after) =>
    db
      .select({ count: count() })
      .from(mealFeedbackCalls)
      .where(gt(mealFeedbackCalls.startedAt, after))
      .get()?.count ?? 0,
  hasSettingQuestion: () =>
    db
      .select({ mealId: mealFeedbackSettingQuestions.mealId })
      .from(mealFeedbackSettingQuestions)
      .limit(1)
      .get() !== undefined,
  insertDecision: ({ mealId, decidedAt, chosen }) => {
    db.insert(mealFeedbackDecisions).values({ mealId, decidedAt }).run();
    if (chosen === undefined) {
      return;
    }
    const { topic, nutrient, suggestionReason } = chosen;
    db.insert(mealFeedbackTopics).values({ mealId, topic }).run();
    if (nutrient !== undefined) {
      db.insert(mealFeedbackTopicNutrients).values({ mealId, nutrient }).run();
    }
    if (suggestionReason !== undefined) {
      db.insert(mealFeedbackSuggestions).values({ mealId, reason: suggestionReason }).run();
    }
  },
  insertCall: (call) => {
    db.insert(mealFeedbackCalls).values(call).run();
  },
  insertFeedback: (feedback) => {
    db.insert(mealFeedbacks).values(feedback).run();
  },
  insertSettingQuestion: (question) => {
    db.insert(mealFeedbackSettingQuestions).values(question).run();
  },
});
