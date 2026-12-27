import { eq, sql } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { dishTables } from "../../dish/durable-object/dish-tables";
import type { RecordId } from "../../domain/record-id";
import type { EstimationTarget } from "../domain/estimation-target";
import { toIngredientAddition } from "../domain/to-ingredient-addition";
import { estimationTables } from "./estimation-tables";

const { mealEstimationSchedules } = estimationTables;
const { dishes, dishEstimationSchedules, dishIngredientAdditionSchedules } = dishTables;

export const estimationScheduleTargets = {
  subquery: (db: DrizzleSqliteDODatabase) =>
    db
      .select({
        estimationScheduleId: mealEstimationSchedules.estimationScheduleId,
        mealId: mealEstimationSchedules.mealId,
        dishId: sql<RecordId | null>`null`.as("dish_id"),
        additionName: sql<string | null>`null`.as("addition_name"),
        additionAmount: sql<string | null>`null`.as("addition_amount"),
      })
      .from(mealEstimationSchedules)
      .unionAll(
        db
          .select({
            estimationScheduleId: dishEstimationSchedules.estimationScheduleId,
            mealId: dishes.mealId,
            dishId: dishEstimationSchedules.dishId,
            additionName: dishIngredientAdditionSchedules.name,
            additionAmount: dishIngredientAdditionSchedules.amount,
          })
          .from(dishEstimationSchedules)
          .innerJoin(dishes, eq(dishes.id, dishEstimationSchedules.dishId))
          .leftJoin(
            dishIngredientAdditionSchedules,
            eq(
              dishIngredientAdditionSchedules.estimationScheduleId,
              dishEstimationSchedules.estimationScheduleId,
            ),
          ),
      )
      .as("estimation_schedule_targets"),
  toTarget: ({
    mealId,
    dishId,
    additionName,
    additionAmount,
  }: {
    mealId: RecordId;
    dishId: RecordId | null;
    additionName: string | null;
    additionAmount: string | null;
  }): EstimationTarget =>
    dishId === null
      ? { type: "meal", mealId }
      : {
          type: "dish",
          dishId,
          mealId,
          addition: toIngredientAddition({ name: additionName, amount: additionAmount }),
        },
};
