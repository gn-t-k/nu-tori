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
import { countCallsToday } from "./count-calls-today";
import { listLookupOutcomes } from "./list-lookup-outcomes";
import { listRunningNameKeys } from "./list-running-name-keys";
import type { StopChecks } from "./read-stops";
import { startWorkflow } from "./start-workflow";

const { lookups } = catalogTables;

export type AnswerUnknownShop = (
  words: string,
  stopChecks: StopChecks,
  now: Date,
) => AnswerWithoutItems;

export const createUnknownShopAnswerer = (
  ctx: DurableObjectState,
  env: Env & AnthropicKey,
): AnswerUnknownShop => {
  if (createShopIdentifier(env) === undefined) {
    return (_words, _stopChecks, now) => composeUnknownShop(now);
  }
  const db = drizzle(ctx.storage);
  return (words, stopChecks, now) => {
    if (stopChecks.isShopStopped({ names: [words], domains: [] })) {
      return { answer: "not_found", reason: "stopped", retryAfterSeconds: null };
    }
    const nameKey = normalizeName(words);
    const runningNameKeys = listRunningNameKeys(db, now);
    if (runningNameKeys.includes(nameKey)) return pending;
    const known =
      composeAnswerFromLookups(listLookupOutcomes(db, nameKey), now) ??
      composeDailyLimitAnswer({ spent: countCallsToday(db, now), limit: maximumCallsPerDay }, now);
    if (known !== undefined) return known;
    if (runningNameKeys.length >= maximumRunning.lookups) return pending;
    const { id: lookupId } = db
      .insert(lookups)
      .values({ nameKey, startedAt: now })
      .returning()
      .get();
    startWorkflow(ctx, env.LOOK_UP_SHOP, { lookupId, startedAt: now.getTime() });
    return pending;
  };
};

const composeUnknownShop = (now: Date): AnswerWithoutItems => ({
  answer: "not_found",
  reason: "unknown_shop",
  retryAfterSeconds: computeRetryAfterSeconds({ days: retryDays.unknownShop, failedAt: now }, now),
});

const pending: AnswerWithoutItems = { answer: "pending", retryAfterSeconds: 60 };
