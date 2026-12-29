import { and, eq, gt, isNull } from "drizzle-orm";
import { computeRunningSince } from "../domain/compute-running-since";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { checkConfirmations, checkFailures, checks } = catalogTables;

export const listRunningShopIds = (db: CatalogDatabase, now: Date): number[] =>
  db
    .select({ shopId: checks.shopId })
    .from(checks)
    .leftJoin(checkConfirmations, eq(checkConfirmations.checkId, checks.id))
    .leftJoin(checkFailures, eq(checkFailures.checkId, checks.id))
    .where(
      and(
        gt(checks.startedAt, computeRunningSince(now)),
        isNull(checkConfirmations.checkId),
        isNull(checkFailures.checkId),
      ),
    )
    .all()
    .map(({ shopId }) => shopId);
