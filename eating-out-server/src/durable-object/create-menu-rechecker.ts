import { R } from "@praha/byethrow";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/durable-sqlite";
import type { SourceToRead } from "../../source-worker/fetch-source";
import type { SourceFingerprint } from "../../source-worker/read-source";
import { findAlarmingRecheck } from "../domain/find-alarming-recheck";
import type { SourceFailure } from "../domain/registration";
import { reportProblem } from "../observability/report-problem";
import { settleReaderCall } from "../settle-reader-call";
import { catalogTables } from "./catalog-tables";
import { createBackgroundRunner } from "./create-background-runner";
import { type CurrentMenu, findCurrentMenu } from "./find-current-menu";
import { findLastCheck } from "./find-last-check";
import { listDomains } from "./list-domains";
import { listRechecksToday } from "./list-rechecks-today";
import type { Shop } from "./list-shops";
import { readStoppableShop } from "./read-stoppable-shop";
import { readStopsSince, type StopChecks } from "./read-stops";

const { checkConfirmations, checkFailures, checks } = catalogTables;

export type RecheckTarget = {
  shop: Shop;
  current: CurrentMenu;
  stopChecks: StopChecks;
  startedAt: Date;
};

export type MenuRechecker = {
  isRunning: (shopId: number) => boolean;
  start: (target: RecheckTarget) => void;
};

export const createMenuRechecker = (ctx: DurableObjectState, env: Env): MenuRechecker => {
  const db = drizzle(ctx.storage);
  const runner = createBackgroundRunner<number>(ctx, maximumRunningRechecks);

  // 値を消したあとの登録は、消した記録と同じ id になりうるので、始めた時刻まで照らす
  const deleteCheck = (checkId: number, shopId: number, startedAt: Date): void => {
    db.delete(checks)
      .where(
        and(eq(checks.id, checkId), eq(checks.shopId, shopId), eq(checks.startedAt, startedAt)),
      )
      .run();
  };

  const recheck = async (
    checkId: number,
    source: SourceToRead,
    { shop, current, startedAt }: RecheckTarget,
  ): Promise<void> => {
    const reading = await settleReaderCall(env.SOURCE_READER.readFingerprint(source));
    const stopsSinceStart = await readStopsSince(env, startedAt);
    const { names, domains } = readStoppableShop(db, shop);
    const passedHosts = R.isSuccess(reading) ? reading.value.passedHosts : [];
    const isStopped = stopsSinceStart.isShopStopped({
      names,
      domains: [...domains, ...passedHosts],
    });
    const reason = findFailureReason(reading, current);
    const isSuperseded =
      findLastCheck(db, shop.id)?.id !== checkId ||
      findCurrentMenu(db, shop.id)?.menuId !== current.menuId;
    if (isStopped || isSuperseded) {
      deleteCheck(checkId, shop.id, startedAt);
      return;
    }
    const now = new Date();
    if (reason === undefined) {
      const { menuId } = current;
      db.insert(checkConfirmations)
        .values({ checkId, shopId: shop.id, menuId, confirmedAt: now })
        .run();
    } else {
      db.insert(checkFailures).values({ checkId, reason, failedAt: now }).run();
      if (findAlarmingRecheck(listRechecksToday(db, now))?.checkId === checkId) {
        reportProblem("EatingOutRechecksFailing");
      }
    }
  };

  return {
    isRunning: runner.isRunning,
    start: (target) => {
      const { shop, current, stopChecks, startedAt } = target;
      runner.start(shop.id, () => {
        const source = {
          url: current.sourceUrl,
          domains: listDomains(db, shop.id),
          stoppedDomains: stopChecks.stoppedDomains,
        };
        const { id: checkId } = db
          .insert(checks)
          .values({ shopId: shop.id, sourceUrl: current.sourceUrl, startedAt })
          .returning()
          .get();
        return recheck(checkId, source, target);
      });
    },
  };
};

const findFailureReason = (
  reading: R.Result<SourceFingerprint, SourceFailure>,
  { contentHash }: CurrentMenu,
): Exclude<SourceFailure["reason"], "stopped"> | "content_changed" | undefined => {
  if (R.isFailure(reading)) {
    return reading.error.reason === "stopped" ? "source_error" : reading.error.reason;
  }
  return reading.value.contentHash === contentHash ? undefined : "content_changed";
};

const maximumRunningRechecks = 3;
