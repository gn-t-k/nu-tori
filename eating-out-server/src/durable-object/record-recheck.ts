import { R } from "@praha/byethrow";
import { isMatching, match, P } from "ts-pattern";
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
import type { MenuPage } from "./insert-menu";
import { listMenuPages } from "./list-menu-pages";
import { listRechecksToday } from "./list-rechecks-today";
import type { Shop } from "./list-shops";
import type { StopChecks } from "./read-stops";

const { checkConfirmations, checkFailures } = catalogTables;

export type RecheckReading = R.Result<SourceFingerprint, SourceFailure>;

// isMenuLost は、今の表のページが変わったか無くなったかで、調べ直すほかに新しい値を得られないこと
type RecheckFailure = { reason: CheckFailureReason; isMenuLost: boolean };

export type RecheckedPages = {
  batch: number;
  pages: (Pick<MenuPage, "contentHash"> & { failure: SourceFailure | undefined })[];
  passedHosts: string[];
};

export type RecheckOutcome =
  | { state: "unchanged" }
  | { state: "finished"; shopToResearch: Shop | undefined };

export type RecheckContext = { stopChecks: StopChecks; now: Date };

export const recordRecheck = (
  db: CatalogDatabase,
  started: StartedRecheck,
  reading: RecheckReading,
  context: RecheckContext,
): RecheckOutcome =>
  settleRecheck(db, started, context, {
    passedHosts: R.isSuccess(reading) ? reading.value.passedHosts : [],
    findFailure: ({ contentHash }) => findReadingFailure(reading, contentHash),
    confirm: saveConfirmation(db, started, context),
  });

export const compareRecheckedPages = (
  db: CatalogDatabase,
  { batch, ...started }: StartedRecheck & Pick<RecheckedPages, "batch">,
  { pages, passedHosts }: Omit<RecheckedPages, "batch">,
  context: RecheckContext,
): RecheckOutcome =>
  settleRecheck(db, started, context, {
    passedHosts,
    findFailure: () => findPageFailure(listMenuPages(db, started.menuId, batch), pages),
    confirm: () => ({ state: "unchanged" }),
  });

export const confirmRecheck = (
  db: CatalogDatabase,
  started: StartedRecheck,
  context: RecheckContext,
): RecheckOutcome =>
  settleRecheck(db, started, context, {
    passedHosts: [],
    findFailure: () => undefined,
    confirm: saveConfirmation(db, started, context),
  });

const saveConfirmation =
  (db: CatalogDatabase, { checkId, menuId }: StartedRecheck, { now }: RecheckContext) =>
  ({ id: shopId }: Shop): RecheckOutcome => {
    db.insert(checkConfirmations).values({ checkId, shopId, menuId, confirmedAt: now }).run();
    return finished;
  };

const settleRecheck = (
  db: CatalogDatabase,
  started: StartedRecheck,
  { stopChecks, now }: RecheckContext,
  {
    passedHosts,
    findFailure,
    confirm,
  }: {
    passedHosts: readonly string[];
    findFailure: (current: CurrentMenu) => RecheckFailure | undefined;
    confirm: (shop: Shop) => RecheckOutcome;
  },
): RecheckOutcome => {
  const { checkId } = started;
  return match(findUnfinishedRecheck(db, started, { stopChecks, passedHosts }))
    .returnType<RecheckOutcome>()
    .with(undefined, () => finished)
    .with({ state: "discarded" }, () => {
      deleteCheck(db, checkId);
      return finished;
    })
    .with({ state: "active" }, ({ shop, current }) => {
      const failure = findFailure(current);
      if (failure === undefined) return confirm(shop);
      const { reason, isMenuLost } = failure;
      db.insert(checkFailures).values({ checkId, reason, failedAt: now }).run();
      if (findAlarmingRecheck(listRechecksToday(db, now))?.checkId === checkId) {
        reportProblem("EatingOutRechecksFailing");
      }
      return { state: "finished", shopToResearch: isMenuLost ? shop : undefined };
    })
    .exhaustive();
};

const finished: RecheckOutcome = { state: "finished", shopToResearch: undefined };

const findReadingFailure = (
  reading: RecheckReading,
  contentHash: string,
): RecheckFailure | undefined =>
  match(reading)
    .returnType<RecheckFailure | undefined>()
    .with({ type: "Success" }, ({ value }) =>
      value.contentHash === contentHash ? undefined : contentChanged,
    )
    .with({ type: "Failure" }, ({ error }) => toRecheckFailure(error))
    .exhaustive();

// 調べたときに開けなかったページは、開けるようになったら、変わったとみる
const findPageFailure = (
  known: readonly MenuPage[],
  opened: RecheckedPages["pages"],
): RecheckFailure | undefined =>
  known
    .map(({ contentHash }, index): RecheckFailure | undefined => {
      const page = opened[index];
      if (page === undefined) throw new Error("開き直したページの数が合わない");
      if (page.contentHash === contentHash) return undefined;
      return page.failure === undefined ? contentChanged : toRecheckFailure(page.failure);
    })
    .find((failure) => failure !== undefined);

const contentChanged: RecheckFailure = { reason: "content_changed", isMenuLost: true };

const toRecheckFailure = (failure: SourceFailure): RecheckFailure => ({
  reason: failure.reason === "stopped" ? "source_error" : failure.reason,
  isMenuLost: failure.reason === "unreadable" || isGone(failure),
});

const isGone = isMatching({
  reason: "source_error",
  cause: { type: "status", status: P.union(404, 410) },
});
