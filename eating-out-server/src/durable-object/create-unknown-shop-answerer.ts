import { R } from "@praha/byethrow";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { isAccountError } from "../anthropic/is-account-error";
import { composeAnswerFromLookups } from "../domain/compose-answer-from-lookups";
import { composeDailyLimitAnswer } from "../domain/compose-daily-limit-answer";
import { computeRetryAfterSeconds } from "../domain/compute-retry-after-seconds";
import { normalizeName } from "../domain/normalize-name";
import { retryDays } from "../domain/retry-days";
import type { AnswerWithoutItems } from "../domain/search-answer";
import type { ShopIdentifier } from "../domain/shop-identifier";
import { reportException } from "../observability/report-exception";
import { reportProblem } from "../observability/report-problem";
import { catalogTables } from "./catalog-tables";
import { countCallsToday } from "./count-calls-today";
import { createBackgroundRunner } from "./create-background-runner";
import { isLookupForgotten, type StartedLookup } from "./is-lookup-forgotten";
import { listLookupOutcomes } from "./list-lookup-outcomes";
import { lookUpShops } from "./look-up-shops";
import type { StopChecks } from "./read-stops";

const { lookupMisses, lookups } = catalogTables;

export type AnswerUnknownShop = (
  words: string,
  stopChecks: StopChecks,
  now: Date,
) => AnswerWithoutItems;

export const createUnknownShopAnswerer = (
  ctx: DurableObjectState,
  identifier: ShopIdentifier | undefined,
): AnswerUnknownShop => {
  if (identifier === undefined) return (_words, _stopChecks, now) => composeUnknownShop(now);
  const db = drizzle(ctx.storage);
  const runner = createBackgroundRunner<string>(ctx, maximumRunningLookups);

  const run = async (lookup: StartedLookup): Promise<void> => {
    const outcome = await lookUpShops(ctx.storage, identifier, lookup).then(
      R.inspectError(({ errorType }) => {
        console.error(failureLabel, errorType);
        if (isAccountError(errorType)) reportProblem("EatingOutAiAccountRefused");
      }),
      (error: unknown) => {
        reportException(failureLabel, error);
        return R.fail({ errorType: "unexpected" });
      },
    );
    if (R.isSuccess(outcome)) return;
    if (isLookupForgotten(db, lookup)) return;
    db.insert(lookupMisses)
      .values({ lookupId: lookup.lookupId, reason: "source_error", missedAt: new Date() })
      .run();
  };

  return (words, stopChecks, now) => {
    if (stopChecks.isShopStopped({ names: [words], domains: [] })) {
      return { answer: "not_found", reason: "stopped", retryAfterSeconds: null };
    }
    const nameKey = normalizeName(words);
    if (runner.isRunning(nameKey)) return pending;
    const known =
      composeAnswerFromLookups(listLookupOutcomes(db, nameKey), now) ??
      composeDailyLimitAnswer(countCallsToday(db, now), now);
    if (known !== undefined) return known;
    runner.start(nameKey, () => {
      const { id: lookupId } = db
        .insert(lookups)
        .values({ nameKey, startedAt: now })
        .returning()
        .get();
      return run({ lookupId, words });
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
const failureLabel = "店の見分けに失敗した";
const maximumRunningLookups = 5;
