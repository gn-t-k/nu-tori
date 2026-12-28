import { eq } from "drizzle-orm";
import type { Failure } from "../domain/compose-answer-without-menu";
import { isFailureReason } from "../domain/failure-reason";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { checkFailures, checks, searches, searchMisses } = catalogTables;

export const listFailures = (db: CatalogDatabase, shopId: number): Failure[] => {
  const misses = db
    .select({ reason: searchMisses.reason, failedAt: searchMisses.missedAt })
    .from(searchMisses)
    .innerJoin(searches, eq(searches.id, searchMisses.searchId))
    .where(eq(searches.shopId, shopId))
    .all();
  const failures = db
    .select({ reason: checkFailures.reason, failedAt: checkFailures.failedAt })
    .from(checkFailures)
    .innerJoin(checks, eq(checks.id, checkFailures.checkId))
    .where(eq(checks.shopId, shopId))
    .all()
    .flatMap(({ reason, failedAt }) => (isFailureReason(reason) ? [{ reason, failedAt }] : []));
  return [...misses, ...failures].toSorted((a, b) => b.failedAt.getTime() - a.failedAt.getTime());
};
