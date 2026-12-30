import { and, eq, gte, inArray, type SQL } from "drizzle-orm";
import { type AiPurpose, type ResearchKind, researchPurposes } from "../domain/ai-purpose";
import { computeAiCost } from "../domain/compute-ai-cost";
import { computeRunningSince } from "../domain/compute-running-since";
import { startMonthInJapan } from "../domain/to-day-in-japan";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { aiCallEstimates, aiCalls, aiCallUsages, searchAiCalls } = catalogTables;

// running は、動いている呼び出しの見積もり
export type AiCost = { spent: number; running: number };

export const computeSearchCost = (db: CatalogDatabase, searchId: number, now: Date): AiCost =>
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
): AiCost => computeMonthlyCost(db, Object.values(researchPurposes[kind]), now);

export const computeMonthlyCost = (
  db: CatalogDatabase,
  purposes: readonly AiPurpose[],
  now: Date,
): AiCost =>
  sumCosts(
    db,
    and(gte(aiCalls.calledAt, startMonthInJapan(now)), inArray(aiCalls.purpose, purposes)),
    now,
  );

export const addRunningCost = ({ spent, running }: AiCost): number => spent + running;

// 段の時間が切れるまでに使った量の返らなかった呼び出しは、もう返らないので、見積もりを使った費用とみる
const sumCosts = (db: CatalogDatabase, isCounted: SQL | undefined, now: Date): AiCost => {
  const runningSince = computeRunningSince(now);
  const costs = { spent: 0, running: 0 };
  for (const { purpose, calledAt, usage, estimate } of db
    .select({
      purpose: aiCalls.purpose,
      calledAt: aiCalls.calledAt,
      usage: aiCallUsages,
      estimate: aiCallEstimates,
    })
    .from(aiCalls)
    .leftJoin(aiCallUsages, eq(aiCallUsages.aiCallId, aiCalls.id))
    .leftJoin(aiCallEstimates, eq(aiCallEstimates.aiCallId, aiCalls.id))
    .where(isCounted)
    .all()) {
    if (usage !== null) costs.spent += computeAiCost(purpose, usage);
    else if (estimate !== null) {
      costs[calledAt > runningSince ? "running" : "spent"] += computeAiCost(purpose, {
        ...estimate,
        cacheReadInputTokens: 0,
        cacheCreationInputTokens: 0,
      });
    }
  }
  return costs;
};
