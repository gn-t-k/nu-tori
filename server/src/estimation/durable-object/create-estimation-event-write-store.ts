import { eq, inArray } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { match, P } from "ts-pattern";
import type { EstimationEventWriteStore } from "../domain/estimation-event-write-store";
import { dishTables } from "../../dish/durable-object/dish-tables";
import { sentTextTables } from "../../sent-text/durable-object/sent-text-tables";
import { estimationTables } from "./estimation-tables";

const {
  estimationSchedules,
  mealEstimationSchedules,
  estimationDeferrals,
  estimationHolds,
  estimations,
  estimationAttempts,
  estimationAttemptResults,
  estimationAttemptErrors,
  estimationCompletions,
  estimationAbandonments,
} = estimationTables;
const { dishEstimationSchedules, dishIngredientAdditionSchedules } = dishTables;
const { mealEatenAtEstimations, estimationCreatedMeals } = sentTextTables;

export const createEstimationEventWriteStore = (
  db: DrizzleSqliteDODatabase,
): EstimationEventWriteStore => ({
  insertMealSchedule: ({ id, dueAt, countedOn, mealId }) => {
    db.insert(estimationSchedules).values({ id, dueAt, countedOn }).run();
    db.insert(mealEstimationSchedules).values({ estimationScheduleId: id, mealId }).run();
  },
  insertDishSchedule: ({ id, dueAt, countedOn, dishId, addition }) => {
    db.insert(estimationSchedules).values({ id, dueAt, countedOn }).run();
    db.insert(dishEstimationSchedules).values({ estimationScheduleId: id, dishId }).run();
    if (addition !== undefined) {
      db.insert(dishIngredientAdditionSchedules)
        .values({ estimationScheduleId: id, ...addition })
        .run();
    }
  },
  removeIngredientAdditions: (dishId) => {
    db.delete(dishIngredientAdditionSchedules)
      .where(
        inArray(
          dishIngredientAdditionSchedules.estimationScheduleId,
          db
            .select({ id: dishEstimationSchedules.estimationScheduleId })
            .from(dishEstimationSchedules)
            .where(eq(dishEstimationSchedules.dishId, dishId)),
        ),
      )
      .run();
  },
  insertDeferral: ({ scheduleId, deferredAt }) => {
    db.insert(estimationDeferrals).values({ estimationScheduleId: scheduleId, deferredAt }).run();
  },
  insertHold: ({ scheduleId, heldAt }) => {
    db.insert(estimationHolds).values({ estimationScheduleId: scheduleId, heldAt }).run();
  },
  insertEstimation: ({ id, scheduleId, startedAt }) => {
    db.insert(estimations).values({ id, estimationScheduleId: scheduleId, startedAt }).run();
  },
  insertAttempt: (attempt) => {
    db.insert(estimationAttempts).values(attempt).run();
  },
  insertAttemptResult: ({ attemptId, endedAt, conclusion }) => {
    db.insert(estimationAttemptResults)
      .values({ estimationAttemptId: attemptId, endedAt, result: conclusion.result })
      .run();
    match(conclusion)
      .with({ result: P.union("succeeded", "timed_out", "invalid_response") }, () => undefined)
      .with({ result: P.union("provider_error", "bad_request") }, ({ errorType }) => {
        db.insert(estimationAttemptErrors)
          .values({ estimationAttemptId: attemptId, errorType })
          .run();
      })
      .exhaustive();
  },
  insertCompletion: (completion) => {
    db.insert(estimationCompletions).values(completion).run();
  },
  insertAbandonment: (abandonment) => {
    db.insert(estimationAbandonments).values(abandonment).run();
  },
  insertMealEatenAtEstimation: ({ estimationId, eatenAt }) => {
    const scheduled = db
      .select({ mealId: mealEstimationSchedules.mealId })
      .from(estimations)
      .innerJoin(
        mealEstimationSchedules,
        eq(mealEstimationSchedules.estimationScheduleId, estimations.estimationScheduleId),
      )
      .where(eq(estimations.id, estimationId))
      .get();
    if (scheduled === undefined) {
      throw new Error(`食事の予定から始まった推定でない: ${estimationId}`);
    }
    db.insert(mealEatenAtEstimations)
      .values({ mealId: scheduled.mealId, estimationId, eatenAt })
      .run();
  },
  insertCreatedMeal: (createdMeal) => {
    db.insert(estimationCreatedMeals).values(createdMeal).run();
  },
});
