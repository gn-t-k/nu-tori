import { eq } from "drizzle-orm";
import type { Failure } from "../domain/compose-answer-without-menu";
import { isFailureReason } from "../domain/failure-reason";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { listSearchFailures } from "./list-search-failures";

const { checkFailures, checks, menuRetractions, menus } = catalogTables;

export const listFailures = (db: CatalogDatabase, shopId: number): Failure[] => {
  const failures = db
    .select({ reason: checkFailures.reason, failedAt: checkFailures.failedAt })
    .from(checkFailures)
    .innerJoin(checks, eq(checks.id, checkFailures.checkId))
    .where(eq(checks.shopId, shopId))
    .all()
    .flatMap(({ reason, failedAt }) => (isFailureReason(reason) ? [{ reason, failedAt }] : []));
  return [
    ...listSearchFailures(db, shopId),
    ...failures,
    ...listRetractionFailures(db, shopId),
  ].toSorted(isNewer);
};

// 値のある店を調べ直す前に見る失敗。今の表を確かめる前のものは、もう関わらない
export const listFailuresSinceChecked = (
  db: CatalogDatabase,
  shopId: number,
  checkedAt: Date,
): Failure[] =>
  [...listSearchFailures(db, shopId), ...listRetractionFailures(db, shopId)]
    .filter(({ failedAt }) => failedAt > checkedAt)
    .toSorted(isNewer);

const isNewer = (a: Failure, b: Failure): number => b.failedAt.getTime() - a.failedAt.getTime();

const listRetractionFailures = (db: CatalogDatabase, shopId: number): Failure[] =>
  db
    .select({ failedAt: menuRetractions.retractedAt })
    .from(menuRetractions)
    .innerJoin(menus, eq(menus.id, menuRetractions.menuId))
    .where(eq(menus.shopId, shopId))
    .all()
    .map(({ failedAt }) => ({ reason: "value_rejected" as const, failedAt }));
