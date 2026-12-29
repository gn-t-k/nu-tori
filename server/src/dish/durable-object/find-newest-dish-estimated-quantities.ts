import { eq } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { RecordId } from "../../domain/record-id";
import { isOneOfIds } from "../../durable-object/is-one-of-ids";
import { estimationTables } from "../../estimation/durable-object/estimation-tables";
import { dishTables } from "./dish-tables";
import { newestDishEstimationLast } from "./newest-dish-estimation-last";

const { dishEstimatedQuantities } = dishTables;
const { estimations, estimationCompletions, estimationAbandonments } = estimationTables;

export const findNewestDishEstimatedQuantities = (
  db: DrizzleSqliteDODatabase,
  dishIds: readonly RecordId[],
): Map<RecordId, { quantity: number; unit: string }> =>
  new Map(
    db
      .select({
        dishId: dishEstimatedQuantities.dishId,
        quantity: dishEstimatedQuantities.quantity,
        unit: dishEstimatedQuantities.unit,
      })
      .from(dishEstimatedQuantities)
      .innerJoin(estimations, eq(estimations.id, dishEstimatedQuantities.estimationId))
      .leftJoin(estimationCompletions, eq(estimationCompletions.estimationId, estimations.id))
      .leftJoin(estimationAbandonments, eq(estimationAbandonments.estimationId, estimations.id))
      .where(isOneOfIds(dishEstimatedQuantities.dishId, dishIds))
      .orderBy(...newestDishEstimationLast)
      .all()
      .map(({ dishId, ...estimated }) => [dishId, estimated]),
  );
