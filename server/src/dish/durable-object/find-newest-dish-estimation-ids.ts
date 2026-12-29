import { eq } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { RecordId } from "../../domain/record-id";
import { isOneOfIds } from "../../durable-object/is-one-of-ids";
import { estimationTables } from "../../estimation/durable-object/estimation-tables";
import { dishTables } from "./dish-tables";
import { newestDishEstimationLast } from "./newest-dish-estimation-last";

const { dishEstimationApplications } = dishTables;
const { estimations, estimationCompletions, estimationAbandonments } = estimationTables;

export const findNewestDishEstimationIds = (
  db: DrizzleSqliteDODatabase,
  dishIds: readonly RecordId[],
): Map<RecordId, string> =>
  new Map(
    db
      .select({
        dishId: dishEstimationApplications.dishId,
        estimationId: dishEstimationApplications.estimationId,
      })
      .from(dishEstimationApplications)
      .innerJoin(estimations, eq(estimations.id, dishEstimationApplications.estimationId))
      .leftJoin(estimationCompletions, eq(estimationCompletions.estimationId, estimations.id))
      .leftJoin(estimationAbandonments, eq(estimationAbandonments.estimationId, estimations.id))
      .where(isOneOfIds(dishEstimationApplications.dishId, dishIds))
      .orderBy(...newestDishEstimationLast)
      .all()
      .map(({ dishId, estimationId }) => [dishId, estimationId]),
  );
