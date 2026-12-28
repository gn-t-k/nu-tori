import { R } from "@praha/byethrow";
import { count, gte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { composeAnswerFromLookups } from "../domain/compose-answer-from-lookups";
import { composeDailyLimitAnswer } from "../domain/compose-daily-limit-answer";
import { computeRetryAfterSeconds } from "../domain/compute-retry-after-seconds";
import { normalizeName } from "../domain/normalize-name";
import type { SearchAnswer } from "../domain/search-answer";
import type { ShopIdentifier } from "../domain/shop-identifier";
import { startDayInJapan } from "../domain/to-day-in-japan";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { listLookupOutcomes } from "./list-lookup-outcomes";
import { lookUpShops } from "./look-up-shops";
import type { StopChecks } from "./read-stops";

const { aiCalls, lookupMisses, lookups } = catalogTables;

export type AnswerUnknownShop = (words: string, stopChecks: StopChecks, now: Date) => SearchAnswer;

export const createUnknownShopAnswerer = (
  ctx: DurableObjectState,
  identifier: ShopIdentifier | undefined,
): AnswerUnknownShop => {
  if (identifier === undefined) return (_words, _stopChecks, now) => composeUnknownShop(now);
  const db = drizzle(ctx.storage);
  const runningNameKeys = new Set<string>();

  const run = async (words: string, startedAt: Date): Promise<void> => {
    const { id: lookupId } = db
      .insert(lookups)
      .values({ nameKey: normalizeName(words), startedAt })
      .returning()
      .get();
    const outcome = await lookUpShops(ctx.storage, identifier, { lookupId, words }).catch(
      // Drizzle の例外の文は、書こうとした値を含む
      (error: unknown) => R.fail({ errorType: error instanceof Error ? error.name : typeof error }),
    );
    if (R.isSuccess(outcome)) return;
    console.error("店の見分けに失敗した", outcome.error.errorType);
    db.insert(lookupMisses)
      .values({ lookupId, reason: "source_error", missedAt: new Date() })
      .run();
  };

  return (words, stopChecks, now) => {
    if (stopChecks.isShopStopped({ names: [words], domains: [] })) {
      return { answer: "not_found", reason: "stopped", retryAfterSeconds: null };
    }
    const nameKey = normalizeName(words);
    if (runningNameKeys.has(nameKey)) return pending;
    const known =
      composeAnswerFromLookups(listLookupOutcomes(db, nameKey), now) ??
      composeDailyLimitAnswer(countCallsToday(db, now), now);
    if (known !== undefined) return known;
    if (runningNameKeys.size < maximumRunningLookups) {
      runningNameKeys.add(nameKey);
      ctx.waitUntil(run(words, now).finally(() => runningNameKeys.delete(nameKey)));
    }
    return pending;
  };
};

const composeUnknownShop = (now: Date): SearchAnswer => {
  const reason = "unknown_shop";
  const failure = { reason, consecutiveCount: 1, failedAt: now } as const;
  return {
    answer: "not_found",
    reason,
    retryAfterSeconds: computeRetryAfterSeconds(failure, now),
  };
};

const countCallsToday = (db: CatalogDatabase, now: Date): number =>
  db
    .select({ count: count() })
    .from(aiCalls)
    .where(gte(aiCalls.calledAt, startDayInJapan(now)))
    .get()?.count ?? 0;

const pending: SearchAnswer = { answer: "pending", retryAfterSeconds: 60 };
const maximumRunningLookups = 5;
