import { eq } from "drizzle-orm";
import { findAlarmingRecheck } from "../domain/find-alarming-recheck";
import type { RecheckOutcome } from "../domain/recheck-outcome";
import { reportProblem } from "../observability/report-problem";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { findUnfinishedRecheck, type StartedRecheck } from "./find-unfinished-recheck";
import { listRechecksToday } from "./list-rechecks-today";
import type { StopChecks } from "./read-stops";

const { checkConfirmations, checkFailures, checks } = catalogTables;

export const recordRecheck = (
  db: CatalogDatabase,
  started: StartedRecheck,
  outcome: RecheckOutcome,
  stopChecks: StopChecks,
  now: Date,
): void => {
  const { checkId, menuId } = started;
  const recheck = findUnfinishedRecheck(db, started, stopChecks);
  if (recheck === undefined) return;
  if (recheck.state === "discarded" || outcome === "stopped") {
    db.delete(checks).where(eq(checks.id, checkId)).run();
    return;
  }
  if (outcome === "unchanged") {
    const { shopId } = recheck;
    db.insert(checkConfirmations).values({ checkId, shopId, menuId, confirmedAt: now }).run();
    return;
  }
  db.insert(checkFailures).values({ checkId, reason: outcome, failedAt: now }).run();
  if (findAlarmingRecheck(listRechecksToday(db, now))?.checkId === checkId) {
    reportProblem("EatingOutRechecksFailing");
  }
};
