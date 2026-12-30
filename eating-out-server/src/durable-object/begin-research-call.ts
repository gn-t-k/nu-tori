import { type ResearchActivity, researchPurposes } from "../domain/ai-purpose";
import { type AiEstimate, computeAiCost } from "../domain/compute-ai-cost";
import { researchLimits } from "../domain/research-limits";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { computeMonthlyResearchCost, computeSearchCost } from "./compute-search-cost";
import type { ActiveSearch } from "./find-unfinished-search";
import { deleteSearch, recordSearchMiss } from "./settle-search";

const { aiCallEstimates, aiCalls, searchAiCalls } = catalogTables;

export type ResearchCall = { activity: ResearchActivity; model: string; estimate: AiEstimate };

// waiting は、動いている呼び出しが終わるまで、上限を超えずに始められるか分からないこと
export type BegunResearchCall = { state: "begun"; aiCallId: number } | { state: "waiting" };

export const beginResearchCall = (
  db: CatalogDatabase,
  { searchId, kind }: ActiveSearch,
  { activity, model, estimate }: ResearchCall,
  now: Date,
): BegunResearchCall | undefined => {
  const month = {
    ...computeMonthlyResearchCost(db, kind, now),
    limit: researchLimits.dollarsPerMonth[kind],
  };
  if (month.spent >= month.limit) {
    deleteSearch(db, searchId);
    return undefined;
  }
  const search = {
    ...computeSearchCost(db, searchId, now),
    limit: researchLimits.dollarsPerSearch,
  };
  if (search.spent >= search.limit) {
    recordSearchMiss(db, searchId, "source_error", now);
    return undefined;
  }
  const purpose = researchPurposes[kind][activity];
  const own = computeAiCost(purpose, {
    ...estimate,
    cacheReadInputTokens: 0,
    cacheCreationInputTokens: 0,
  });
  const mayExceed = [month, search].some(
    ({ spent, running, limit }) => running > 0 && spent + running + own > limit,
  );
  if (mayExceed) return { state: "waiting" };
  const { id: aiCallId } = db
    .insert(aiCalls)
    .values({ purpose, model, calledAt: now })
    .returning()
    .get();
  db.insert(aiCallEstimates)
    .values({ aiCallId, ...estimate })
    .run();
  db.insert(searchAiCalls).values({ aiCallId, searchId }).run();
  return { state: "begun", aiCallId };
};
