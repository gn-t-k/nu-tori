import { and, eq, inArray, lte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/durable-sqlite";
import type { AnthropicKey } from "../anthropic/anthropic-key";
import { createMenuResearcher } from "../anthropic/create-menu-researcher";
import { composeAnswerWithoutMenu } from "../domain/compose-answer-without-menu";
import {
  composeDailyLimitAnswer,
  composeMonthlyLimitAnswer,
} from "../domain/compose-daily-limit-answer";
import { computeRunningSince } from "../domain/compute-running-since";
import { computeSecondsUntilRetry } from "../domain/compute-seconds-until-retry";
import { maximumRunning } from "../domain/maximum-running";
import { researchLimits } from "../domain/research-limits";
import type { AnswerWithoutItems } from "../domain/search-answer";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { addRunningCost, computeMonthlyResearchCost } from "./compute-search-cost";
import { countRequesterStart } from "./count-requester-start";
import { countSearchesToday } from "./count-searches-today";
import { findCurrentMenu } from "./find-current-menu";
import { isSearchUnfinished } from "./is-search-unfinished";
import { listDomains } from "./list-domains";
import { listFailures, listFailuresSinceChecked } from "./list-failures";
import type { Shop } from "./list-shops";
import { readStoppableShop } from "./read-stoppable-shop";
import type { StopChecks } from "./read-stops";
import { findRequesterLimit } from "./find-requester-limit";
import { scheduleCleanup } from "./schedule-cleanup";
import { startWorkflow } from "./start-workflow";

const { searches, searchFindings, searchMisses, searchPages, searchPickups } = catalogTables;

// start は、調べているあいだは pending を、始めないなら、値の無い店にその理由を返す返事を返す
export type MenuResearch = {
  isRunning: (shopId: number, now: Date) => boolean;
  start: (
    shop: Shop,
    context: { stopChecks: StopChecks; requester?: string | undefined },
    now: Date,
  ) => AnswerWithoutItems;
};

export const createMenuResearch = (
  ctx: DurableObjectState,
  env: Env & AnthropicKey,
): MenuResearch | undefined => {
  if (createMenuResearcher(env) === undefined) return undefined;
  const db = drizzle(ctx.storage);
  return {
    isRunning: (shopId, now) => listResearchedShopIds(db, now).includes(shopId),
    start: (shop, { stopChecks, requester }, now) => {
      const current = findCurrentMenu(db, shop.id);
      const runningShopIds = listResearchedShopIds(db, now);
      const kind = current === undefined ? "first" : "again";
      const refusal = stopChecks.isShopStopped(readStoppableShop(db, shop))
        ? stopped(shop)
        : runningShopIds.includes(shop.id)
          ? pending
          : (findReasonToWait(db, shop, current?.checkedAt, now) ??
            composeDailyLimitAnswer(
              { spent: countSearchesToday(db, now), limit: researchLimits.searchesPerDay },
              now,
            ) ??
            findRequesterLimit(db, { requester, kind: "search" }, now) ??
            composeMonthlyLimitAnswer(
              {
                spent: addRunningCost(computeMonthlyResearchCost(db, kind, now)),
                limit: researchLimits.dollarsPerMonth[kind],
              },
              now,
            ));
      if (refusal !== undefined) return refusal;
      if (runningShopIds.length >= maximumRunning.researchesWithWaiting) return pending;
      deleteInterruptedWork(db, now);
      const { id: searchId } = db
        .insert(searches)
        .values({ shopId: shop.id, startedAt: now })
        .returning()
        .get();
      const undoCount = countRequesterStart(db, { requester, kind: "search" }, now);
      ctx.waitUntil(scheduleCleanup(ctx.storage, now));
      startWorkflow(
        ctx,
        env.RESEARCH_MENU,
        { searchId, menuId: current?.menuId ?? null, startedAt: now.getTime() },
        () => {
          db.delete(searches)
            .where(and(eq(searches.id, searchId), eq(searches.startedAt, now)))
            .run();
          undoCount();
        },
      );
      return pending;
    },
  };
};

const pending: AnswerWithoutItems = { answer: "pending", retryAfterSeconds: 60 };

const stopped = ({ name }: Shop): AnswerWithoutItems => ({
  answer: "not_found",
  reason: "stopped",
  shop: name,
  retryAfterSeconds: null,
});

const findReasonToWait = (
  db: CatalogDatabase,
  { id, name }: Shop,
  checkedAt: Date | undefined,
  now: Date,
): AnswerWithoutItems | undefined => {
  if (listDomains(db, id).length === 0) {
    return composeAnswerWithoutMenu(name, [{ reason: "unverified_site", failedAt: now }], now);
  }
  const failures =
    checkedAt === undefined ? listFailures(db, id) : listFailuresSinceChecked(db, id, checkedAt);
  const [latest, ...older] = failures;
  return latest === undefined || computeSecondsUntilRetry([latest, ...older], now) === 0
    ? undefined
    : composeAnswerWithoutMenu(name, failures, now);
};

const listResearchedShopIds = (db: CatalogDatabase, now: Date): number[] =>
  db
    .select({ shopId: searches.shopId })
    .from(searches)
    .leftJoin(searchPickups, eq(searchPickups.searchId, searches.id))
    .leftJoin(searchFindings, eq(searchFindings.searchId, searches.id))
    .leftJoin(searchMisses, eq(searchMisses.searchId, searches.id))
    .where(isSearchUnfinished(now))
    .all()
    .map(({ shopId }) => shopId);

// 途切れた調べものは、自分では片付けない
const deleteInterruptedWork = (db: CatalogDatabase, now: Date): void => {
  const interrupted = db
    .select({ id: searchPickups.searchId })
    .from(searchPickups)
    .where(lte(searchPickups.pickedUpAt, computeRunningSince(now, researchLimits.runningMinutes)));
  db.delete(searchPages).where(inArray(searchPages.searchId, interrupted)).run();
};
