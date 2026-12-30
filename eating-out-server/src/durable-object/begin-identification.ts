import { and, eq, gt } from "drizzle-orm";
import type { AiModel } from "../domain/compute-ai-cost";
import { maximumCallsPerDay } from "../domain/maximum-calls-per-day";
import { reportProblem } from "../observability/report-problem";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { countCallsToday } from "./count-calls-today";
import { findUnfinishedNameKey, type StartedLookup } from "./find-unfinished-name-key";
import { listShopsWithDomain } from "./list-shops";
import type { StopChecks } from "./read-stops";

const { aiCalls, lookups } = catalogTables;

export type BegunIdentification = { aiCallId: number; nameKey: string; registeredNames: string[] };

export const beginIdentification = (
  db: CatalogDatabase,
  started: StartedLookup,
  { model, stopChecks }: { model: AiModel; stopChecks: StopChecks },
  now: Date,
): BegunIdentification | undefined => {
  const nameKey = findUnfinishedNameKey(db, started);
  if (nameKey === undefined || hasNewerLookup(db, started.lookupId, nameKey)) return undefined;
  const callCount = countCallsToday(db, now);
  if (
    callCount >= maximumCallsPerDay ||
    stopChecks.isShopStopped({ names: [nameKey], domains: [] })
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
  return { aiCallId, nameKey, registeredNames };
};

const hasNewerLookup = (db: CatalogDatabase, lookupId: number, nameKey: string): boolean =>
  db
    .select({ id: lookups.id })
    .from(lookups)
    .where(and(eq(lookups.nameKey, nameKey), gt(lookups.id, lookupId)))
    .get() !== undefined;
