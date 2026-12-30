import { and, count, eq, gt, gte, inArray, isNull, lte } from "drizzle-orm";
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
import { startDayInJapan } from "../domain/to-day-in-japan";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { computeMonthlyResearchCost, type ResearchCost } from "./compute-search-cost";
import { findCurrentMenu } from "./find-current-menu";
import { listDomains } from "./list-domains";
import { listFailures, listFailuresSinceChecked } from "./list-failures";
import type { Shop } from "./list-shops";
import { readStoppableShop } from "./read-stoppable-shop";
import type { StopChecks } from "./read-stops";
import { startWorkflow } from "./start-workflow";

const { searches, searchFindings, searchMisses, searchPages } = catalogTables;

// start は、調べているあいだは pending を、始めないなら、値の無い店にその理由を返す返事を返す
export type MenuResearch = {
  isRunning: (shopId: number, now: Date) => boolean;
  start: (shop: Shop, stopChecks: StopChecks, now: Date) => AnswerWithoutItems;
};

export const createMenuResearch = (
  ctx: DurableObjectState,
  env: Env & AnthropicKey,
): MenuResearch | undefined => {
  if (createMenuResearcher(env) === undefined) return undefined;
  const db = drizzle(ctx.storage);
  return {
    isRunning: (shopId, now) => listResearchedShopIds(db, now).includes(shopId),
    start: (shop, stopChecks, now) => {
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
            composeMonthlyLimitAnswer(
              {
                spent: sum(computeMonthlyResearchCost(db, kind, now)),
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
      startWorkflow(ctx, env.RESEARCH_MENU, {
        searchId,
        menuId: current?.menuId ?? null,
        startedAt: now.getTime(),
      });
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
    .leftJoin(searchFindings, eq(searchFindings.searchId, searches.id))
    .leftJoin(searchMisses, eq(searchMisses.searchId, searches.id))
    .where(
      and(
        gt(searches.startedAt, computeRunningSince(now, researchLimits.runningMinutes)),
        isNull(searchFindings.searchId),
        isNull(searchMisses.searchId),
      ),
    )
    .all()
    .map(({ shopId }) => shopId);

const sum = ({ spent, running }: ResearchCost): number => spent + running;

const countSearchesToday = (db: CatalogDatabase, now: Date): number =>
  db
    .select({ count: count() })
    .from(searches)
    .where(gte(searches.startedAt, startDayInJapan(now)))
    .get()?.count ?? 0;

// 途切れた調べものは、自分では片付けない
const deleteInterruptedWork = (db: CatalogDatabase, now: Date): void => {
  const interrupted = db
    .select({ id: searches.id })
    .from(searches)
    .where(lte(searches.startedAt, computeRunningSince(now, researchLimits.runningMinutes)));
  db.delete(searchPages).where(inArray(searchPages.searchId, interrupted)).run();
};
