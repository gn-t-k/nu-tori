import { eq } from "drizzle-orm";
import { maximumCallsPerDay } from "../domain/maximum-calls-per-day";
import type { ShopIdentifier } from "../domain/shop-identifier";
import { reportProblem } from "../observability/report-problem";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { countCallsToday } from "./count-calls-today";
import { findUnfinishedLookupWords, type StartedLookup } from "./find-unfinished-lookup-words";
import { listShopsWithDomain } from "./list-shops";
import type { StopChecks } from "./read-stops";

const { aiCalls, lookups } = catalogTables;

export type BegunIdentification = {
  aiCallId: number;
  request: Parameters<ShopIdentifier["identify"]>[0];
};

export const beginIdentification = (
  db: CatalogDatabase,
  started: StartedLookup,
  { model, stopChecks }: { model: string; stopChecks: StopChecks },
  now: Date,
): BegunIdentification | undefined => {
  const words = findUnfinishedLookupWords(db, started);
  if (words === undefined) return undefined;
  const callCount = countCallsToday(db, now);
  if (
    callCount >= maximumCallsPerDay ||
    stopChecks.isShopStopped({ names: [words], domains: [] })
  ) {
    db.delete(lookups).where(eq(lookups.id, started.lookupId)).run();
    return undefined;
  }
  const { id: aiCallId } = db
    .insert(aiCalls)
    .values({ purpose: "identify_shop", model, calledAt: now })
    .returning()
    .get();
  if (callCount + 1 === maximumCallsPerDay) reportProblem("EatingOutDailyLookupLimitReached");
  const registeredNames = listShopsWithDomain(db, ["developer", "model"]).map(({ name }) => name);
  return { aiCallId, request: { registeredNames, words } };
};
