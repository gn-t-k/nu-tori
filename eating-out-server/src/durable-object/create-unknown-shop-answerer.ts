import { drizzle } from "drizzle-orm/durable-sqlite";
import type { AnthropicKey } from "../anthropic/anthropic-key";
import { createShopIdentifier } from "../anthropic/create-shop-identifier";
import { composeAnswerFromLookups } from "../domain/compose-answer-from-lookups";
import { composeDailyLimitAnswer } from "../domain/compose-daily-limit-answer";
import { computeRetryAfterSeconds } from "../domain/compute-retry-after-seconds";
import { maximumCallsPerDay } from "../domain/maximum-calls-per-day";
import { maximumRunning } from "../domain/maximum-running";
import { normalizeName } from "../domain/normalize-name";
import { retryDays } from "../domain/retry-days";
import type { AnswerWithoutItems } from "../domain/search-answer";
import { catalogTables } from "./catalog-tables";
import { countRequesterStart } from "./count-requester-start";
import { countCallsToday } from "./count-calls-today";
import { listLookupOutcomes } from "./list-lookup-outcomes";
import { listRunningNameKeys } from "./list-running-name-keys";
import type { StopChecks } from "./read-stops";
import { findRequesterLimit } from "./find-requester-limit";
import { scheduleCleanup } from "./schedule-cleanup";
import { startWorkflow } from "./start-workflow";
import { takeLookupRequester } from "./take-lookup-requester";

const { lookupRequesters, lookups } = catalogTables;

export type AnswerUnknownShop = (
  words: string,
  { stopChecks, requester }: { stopChecks: StopChecks; requester: string | undefined },
  now: Date,
) => AnswerWithoutItems;

export const createUnknownShopAnswerer = (
  ctx: DurableObjectState,
  env: Env & AnthropicKey,
): AnswerUnknownShop => {
  if (createShopIdentifier(env) === undefined) {
    return (_words, _context, now) => composeUnknownShop(now);
  }
  const db = drizzle(ctx.storage);
  return (words, { stopChecks, requester }, now) => {
    if (stopChecks.isShopStopped({ names: [words], domains: [] })) {
      return { answer: "not_found", reason: "stopped", retryAfterSeconds: null };
    }
    const nameKey = normalizeName(words);
    const runningNameKeys = listRunningNameKeys(db, now);
    if (runningNameKeys.includes(nameKey)) return pending;
    const known =
      composeAnswerFromLookups(listLookupOutcomes(db, nameKey), now) ??
      composeDailyLimitAnswer(
        { spent: countCallsToday(db, now), limit: maximumCallsPerDay },
        now,
      ) ??
      findRequesterLimit(db, { requester, kind: "lookup" }, now);
    if (known !== undefined) return known;
    if (runningNameKeys.length >= maximumRunning.lookups) return pending;
    const { id: lookupId } = db
      .insert(lookups)
      .values({ nameKey, startedAt: now })
      .returning()
      .get();
    if (requester !== undefined) db.insert(lookupRequesters).values({ lookupId, requester }).run();
    const undoCount = countRequesterStart(db, { requester, kind: "lookup" }, now);
    ctx.waitUntil(scheduleCleanup(ctx.storage, now));
    const started = { lookupId, startedAt: now.getTime() };
    startWorkflow(ctx, env.LOOK_UP_SHOP, started, () => {
      takeLookupRequester(db, started);
      undoCount();
    });
    return pending;
  };
};

const composeUnknownShop = (now: Date): AnswerWithoutItems => ({
  answer: "not_found",
  reason: "unknown_shop",
  retryAfterSeconds: computeRetryAfterSeconds({ days: retryDays.unknownShop, failedAt: now }, now),
});

const pending: AnswerWithoutItems = { answer: "pending", retryAfterSeconds: 60 };
