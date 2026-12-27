import { and, eq, inArray, max } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { dishTables } from "../../dish/durable-object/dish-tables";
import { syncLedgerTables } from "../../durable-object/sync-ledger-tables";
import { toEstimationSchedule } from "../../estimation/domain/to-estimation-schedule";
import { estimationTables } from "../../estimation/durable-object/estimation-tables";
import { toIngredientAddition } from "../../estimation/domain/to-ingredient-addition";
import { ingredientTables } from "../../ingredient/durable-object/ingredient-tables";
import type { DishEstimationStatusStore } from "../domain/dish-estimation-status-store";

const { dishEstimationSchedules, dishIngredientAdditionSchedules } = dishTables;
const { ingredients, addedIngredients } = ingredientTables;
const { syncRequestLogs, syncWriteReceipts } = syncLedgerTables;
const {
  estimationSchedules,
  estimationDeferrals,
  estimationHolds,
  estimations,
  estimationCompletions,
  estimationAbandonments,
  estimationScheduleCancellations,
} = estimationTables;

export const createDishEstimationStatusStore = (
  db: DrizzleSqliteDODatabase,
): DishEstimationStatusStore => ({
  findSchedulesOfDish: (dishId) =>
    db
      .select({
        scheduleId: estimationSchedules.id,
        dueAt: estimationSchedules.dueAt,
        cancellation: estimationScheduleCancellations.estimationScheduleId,
        deferral: estimationDeferrals.estimationScheduleId,
        hold: estimationHolds.estimationScheduleId,
        estimation: estimations.id,
        completion: estimationCompletions.result,
        abandonment: estimationAbandonments.estimationId,
        additionName: dishIngredientAdditionSchedules.name,
        additionAmount: dishIngredientAdditionSchedules.amount,
      })
      .from(dishEstimationSchedules)
      .innerJoin(
        estimationSchedules,
        eq(estimationSchedules.id, dishEstimationSchedules.estimationScheduleId),
      )
      .leftJoin(
        dishIngredientAdditionSchedules,
        eq(
          dishIngredientAdditionSchedules.estimationScheduleId,
          dishEstimationSchedules.estimationScheduleId,
        ),
      )
      .leftJoin(
        estimationScheduleCancellations,
        eq(estimationScheduleCancellations.estimationScheduleId, estimationSchedules.id),
      )
      .leftJoin(
        estimationDeferrals,
        eq(estimationDeferrals.estimationScheduleId, estimationSchedules.id),
      )
      .leftJoin(estimationHolds, eq(estimationHolds.estimationScheduleId, estimationSchedules.id))
      .leftJoin(estimations, eq(estimations.estimationScheduleId, estimationSchedules.id))
      .leftJoin(estimationCompletions, eq(estimationCompletions.estimationId, estimations.id))
      .leftJoin(estimationAbandonments, eq(estimationAbandonments.estimationId, estimations.id))
      .where(eq(dishEstimationSchedules.dishId, dishId))
      .all()
      .map(({ additionName, additionAmount, ...events }) => ({
        ...toEstimationSchedule(events),
        addition: toIngredientAddition({ name: additionName, amount: additionAmount }),
      })),
  findLatestIngredientEnteredAt: (dishId) =>
    db
      .select({ receivedAt: max(syncRequestLogs.receivedAt) })
      .from(syncWriteReceipts)
      .innerJoin(syncRequestLogs, eq(syncRequestLogs.id, syncWriteReceipts.syncRequestLogId))
      .where(
        and(
          eq(syncWriteReceipts.recordType, "ingredient"),
          eq(syncWriteReceipts.kind, "create"),
          eq(syncWriteReceipts.result, "applied"),
          inArray(
            syncWriteReceipts.recordId,
            db
              .select({ id: addedIngredients.ingredientId })
              .from(addedIngredients)
              .innerJoin(ingredients, eq(ingredients.id, addedIngredients.ingredientId))
              .where(eq(ingredients.dishId, dishId)),
          ),
        ),
      )
      .get()?.receivedAt ?? undefined,
});
