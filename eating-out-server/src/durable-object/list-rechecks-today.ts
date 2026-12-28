import { and, eq, gte, lt, ne } from "drizzle-orm";
import type { CheckFailureReason } from "../domain/check-failure-reason";
import type { FinishedRecheck } from "../domain/find-alarming-recheck";
import { startDayInJapan } from "../domain/to-day-in-japan";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { checkConfirmations, checkFailures, checks, menus } = catalogTables;

export const listRechecksToday = (db: CatalogDatabase, now: Date): FinishedRecheck[] => {
  const today = startDayInJapan(now);
  const confirmations = db
    .select({ checkId: checkConfirmations.checkId, finishedAt: checkConfirmations.confirmedAt })
    .from(checkConfirmations)
    .innerJoin(checks, eq(checks.id, checkConfirmations.checkId))
    .innerJoin(menus, eq(menus.id, checkConfirmations.menuId))
    .where(and(gte(checkConfirmations.confirmedAt, today), lt(menus.readAt, checks.startedAt)))
    .all()
    .map((confirmation) => ({ ...confirmation, isFailure: false }));
  const failures = db
    .select({
      checkId: checkFailures.checkId,
      finishedAt: checkFailures.failedAt,
      reason: checkFailures.reason,
    })
    .from(checkFailures)
    .where(and(gte(checkFailures.failedAt, today), ne(checkFailures.reason, "value_rejected")))
    .all()
    .map(({ checkId, finishedAt, reason }) => ({
      checkId,
      finishedAt,
      isFailure: failingReasons.has(reason),
    }));
  return [...confirmations, ...failures]
    .toSorted((a, b) => a.finishedAt.getTime() - b.finishedAt.getTime() || a.checkId - b.checkId)
    .map(({ checkId, isFailure }) => ({ checkId, isFailure }));
};

const failingReasons: ReadonlySet<CheckFailureReason> = new Set([
  "robots_unreachable",
  "unofficial_redirect",
  "source_error",
  "unreadable",
]);
