import { and, eq, gte, inArray, type SQL } from "drizzle-orm";
import { type ResearchKind, researchPurposes } from "../domain/ai-purpose";
import { computeAiCost } from "../domain/compute-ai-cost";
import { computeRunningSince } from "../domain/compute-running-since";
import { startMonthInJapan } from "../domain/to-day-in-japan";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { aiCallEstimates, aiCalls, aiCallUsages, searchAiCalls } = catalogTables;

// running は、動いている呼び出しの見積もり
export type ResearchCost = { spent: number; running: number };

export const computeSearchCost = (db: CatalogDatabase, searchId: number, now: Date): ResearchCost =>
  sumCosts(
    db,
    inArray(
      aiCalls.id,
      db
        .select({ id: searchAiCalls.aiCallId })
        .from(searchAiCalls)
        .where(eq(searchAiCalls.searchId, searchId)),
    ),
    now,
  );

export const computeMonthlyResearchCost = (
  db: CatalogDatabase,
  kind: ResearchKind,
  now: Date,
): ResearchCost =>
  sumCosts(
    db,
    and(
      gte(aiCalls.calledAt, startMonthInJapan(now)),
      inArray(aiCalls.purpose, Object.values(researchPurposes[kind])),
    ),
    now,
  );

// 段の時間が切れるまでに使った量の返らなかった呼び出しは、もう返らないので、見積もりを使った費用とみる
const sumCosts = (db: CatalogDatabase, isCounted: SQL | undefined, now: Date): ResearchCost => {
  const runningSince = computeRunningSince(now);
  const costs = { spent: 0, running: 0 };
  for (const { calledAt, usage, estimate } of db
    .select({ calledAt: aiCalls.calledAt, usage: aiCallUsages, estimate: aiCallEstimates })
    .from(aiCalls)
    .leftJoin(aiCallUsages, eq(aiCallUsages.aiCallId, aiCalls.id))
    .leftJoin(aiCallEstimates, eq(aiCallEstimates.aiCallId, aiCalls.id))
    .where(isCounted)
    .all()) {
    if (usage !== null) costs.spent += computeAiCost(usage);
    else if (estimate !== null) {
      costs[calledAt > runningSince ? "running" : "spent"] += computeAiCost({
        ...estimate,
        cacheReadInputTokens: 0,
        cacheCreationInputTokens: 0,
      });
    }
  }
  return costs;
};
