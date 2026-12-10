import { eq, sql } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { dishTables } from "../../dish/durable-object/dish-tables";
import type { RecordId } from "../../domain/record-id";
import type { EstimationTarget } from "../domain/estimation-target";
import { estimationTables } from "./estimation-tables";

const { mealEstimationSchedules } = estimationTables;
const { dishes, dishEstimationSchedules } = dishTables;

export const estimationScheduleTargets = {
  subquery: (db: DrizzleSqliteDODatabase) =>
    db
      .select({
        estimationScheduleId: mealEstimationSchedules.estimationScheduleId,
        mealId: mealEstimationSchedules.mealId,
        dishId: sql<RecordId | null>`null`.as("dish_id"),
      })
      .from(mealEstimationSchedules)
      .unionAll(
        db
          .select({
            estimationScheduleId: dishEstimationSchedules.estimationScheduleId,
            mealId: dishes.mealId,
            dishId: dishEstimationSchedules.dishId,
          })
          .from(dishEstimationSchedules)
          .innerJoin(dishes, eq(dishes.id, dishEstimationSchedules.dishId)),
      )
      .as("estimation_schedule_targets"),
  toTarget: ({ mealId, dishId }: { mealId: RecordId; dishId: RecordId | null }): EstimationTarget =>
    dishId === null ? { type: "meal", mealId } : { type: "dish", dishId, mealId },
};
