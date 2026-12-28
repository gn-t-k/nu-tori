import { R } from "@praha/byethrow";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { match } from "ts-pattern";
import { acceptAnsweredShops } from "../domain/accept-answered-shops";
import { maximumCallsPerDay } from "../domain/maximum-calls-per-day";
import type { ShopIdentifier } from "../domain/shop-identifier";
import { reportProblem } from "../observability/report-problem";
import { catalogTables } from "./catalog-tables";
import { countCallsToday } from "./count-calls-today";
import { isLookupForgotten, type StartedLookup } from "./is-lookup-forgotten";
import { listShopsWithDomain } from "./list-shops";
import { saveIdentifiedShops } from "./save-identified-shops";

const { aiCalls, aiCallUsages } = catalogTables;

export const lookUpShops = async (
  storage: DurableObjectStorage,
  { model, identify }: ShopIdentifier,
  { lookupId, words }: StartedLookup,
): R.ResultAsync<void, { errorType: string }> => {
  const db = drizzle(storage);
  const signal = AbortSignal.timeout(timeLimitMs);
  const registeredNames = listShopsWithDomain(db, ["developer", "model"]).map(({ name }) => name);
  const calledAt = new Date();
  const { id: aiCallId } = db
    .insert(aiCalls)
    .values({ purpose: "identify_shop", model, calledAt })
    .returning()
    .get();
  if (countCallsToday(db, calledAt) === maximumCallsPerDay) {
    reportProblem("EatingOutDailyLookupLimitReached");
  }
  const identification = await identify({ registeredNames, words }, signal);
  if (identification.usage !== undefined) {
    db.insert(aiCallUsages)
      .values({ aiCallId, ...identification.usage })
      .run();
  }
  return match(identification)
    .with({ result: "failed" }, ({ errorType }) => R.fail({ errorType }))
    .with({ result: "answered" }, ({ shops }) => {
      const identified = acceptAnsweredShops(shops);
      if (identified === undefined) return R.fail({ errorType: "unacceptable_shops" });
      if (signal.aborted) return R.fail({ errorType: "aborted" });
      storage.transactionSync(() => {
        if (isLookupForgotten(db, { lookupId, words })) return;
        saveIdentifiedShops(db, { lookupId, words, identified }, new Date());
      });
      return R.succeed();
    })
    .exhaustive();
};

const timeLimitMs = 120_000;
