import { match } from "ts-pattern";
import { computeCalendarDayInTimeZone } from "../../../domain/compute-calendar-day-in-time-zone";
import type { RecordChangeWriter } from "../../../domain/record-change-writer";
import type { RecordKindStores } from "../../../domain/record-kind-stores";
import type { RecordedMeal } from "./build-reply-context-records";

export const insertRecordedMeal = (
  stores: Pick<RecordKindStores, "meal" | "dish" | "ingredient">,
  writeRecordChanges: RecordChangeWriter,
  { meal, estimation, dishes }: RecordedMeal,
): void => {
  if (estimation !== "settled" && dishes.length > 0) {
    throw new Error("料理は推定の済んだ食事にだけ置く");
  }
  stores.meal.insert(meal);
  const target = { type: "meal" as const, mealId: meal.id };
  const scheduleId = `schedule-${meal.id}`;
  const estimationId = `estimation-${meal.id}`;
  writeRecordChanges(({ estimation: writes }) => {
    writes.scheduleMeal({
      id: scheduleId,
      mealId: meal.id,
      dueAt: meal.sentAt,
      countedOn: computeCalendarDayInTimeZone(meal.sentAt, meal.sentTimeZone),
    });
    match(estimation)
      .with("awaiting", () => undefined)
      .with("failed", () => {
        writes.beginEstimation({
          id: estimationId,
          scheduleId,
          startedAt: meal.sentAt,
          target,
        });
        writes.abandon({ estimationId, abandonedAt: meal.sentAt, target });
      })
      .with("settled", () => {
        writes.beginEstimation({
          id: estimationId,
          scheduleId,
          startedAt: meal.sentAt,
          target,
        });
        writes.complete({
          estimationId,
          completedAt: meal.sentAt,
          target,
          dishCount: dishes.length,
          ingredients: dishes.flatMap(({ ingredients }) => ingredients),
        });
      })
      .exhaustive();
  });
  for (const [positionInMeal, dish] of dishes.entries()) {
    stores.dish.insert({ id: dish.id, mealId: meal.id, name: dish.name, positionInMeal });
    stores.dish.insertEstimationApplication({
      dishId: dish.id,
      estimationId,
      estimatedQuantity: dish.estimatedQuantity,
    });
    for (const [positionInDish, ingredient] of dish.ingredients.entries()) {
      stores.ingredient.insert({
        ...ingredient,
        dishId: dish.id,
        estimationId,
        positionInDish,
      });
    }
  }
};
