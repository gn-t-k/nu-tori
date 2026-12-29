import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import type { SourceFingerprint } from "../../source-worker/read-source";
import type { CheckFailureReason } from "../domain/check-failure-reason";
import { findAlarmingRecheck } from "../domain/find-alarming-recheck";
import type { SourceFailure } from "../domain/registration";
import { reportProblem } from "../observability/report-problem";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { deleteCheck } from "./delete-check";
import type { CurrentMenu } from "./find-current-menu";
import { findUnfinishedRecheck, type StartedRecheck } from "./find-unfinished-recheck";
import { listRechecksToday } from "./list-rechecks-today";
import type { StopChecks } from "./read-stops";

const { checkConfirmations, checkFailures } = catalogTables;

export type RecheckReading = R.Result<SourceFingerprint, SourceFailure>;

export const recordRecheck = (
  db: CatalogDatabase,
  started: StartedRecheck,
  reading: RecheckReading,
  stopChecks: StopChecks,
  now: Date,
): void => {
  const { checkId, menuId } = started;
  const passedHosts = R.isSuccess(reading) ? reading.value.passedHosts : [];
  match(findUnfinishedRecheck(db, started, { stopChecks, passedHosts }))
    .with(undefined, () => undefined)
    .with({ state: "discarded" }, () => deleteCheck(db, checkId))
    .with({ state: "active" }, ({ shopId, current }) => {
      const reason = findFailureReason(reading, current);
      if (reason === undefined) {
        db.insert(checkConfirmations).values({ checkId, shopId, menuId, confirmedAt: now }).run();
        return;
      }
      db.insert(checkFailures).values({ checkId, reason, failedAt: now }).run();
      if (findAlarmingRecheck(listRechecksToday(db, now))?.checkId === checkId) {
        reportProblem("EatingOutRechecksFailing");
      }
    })
    .exhaustive();
};

const findFailureReason = (
  reading: RecheckReading,
  { contentHash }: CurrentMenu,
): CheckFailureReason | undefined =>
  match(reading)
    .returnType<CheckFailureReason | undefined>()
    .with({ type: "Success" }, ({ value }) =>
      value.contentHash === contentHash ? undefined : "content_changed",
    )
    .with({ type: "Failure" }, ({ error: { reason } }) =>
      reason === "stopped" ? "source_error" : reason,
    )
    .exhaustive();
