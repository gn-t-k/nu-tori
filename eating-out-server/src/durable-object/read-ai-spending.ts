import type { ResearchKind } from "../domain/ai-purpose";
import type { AiSpending } from "../domain/ai-spending";
import { maximumCallsPerDay } from "../domain/maximum-calls-per-day";
import { researchLimits } from "../domain/research-limits";
import type { CatalogDatabase } from "./catalog-database";
import {
  addRunningCost,
  computeMonthlyCost,
  computeMonthlyResearchCost,
} from "./compute-search-cost";
import { countCallsToday } from "./count-calls-today";
import { countSearchesToday } from "./count-searches-today";

export const readAiSpending = (db: CatalogDatabase, now: Date): AiSpending => {
  const readResearch = (kind: ResearchKind) => ({
    dollars: addRunningCost(computeMonthlyResearchCost(db, kind, now)),
    dollarsPerMonth: researchLimits.dollarsPerMonth[kind],
  });
  return {
    research: { first: readResearch("first"), again: readResearch("again") },
    searches: { today: countSearchesToday(db, now), perDay: researchLimits.searchesPerDay },
    identification: {
      dollars: addRunningCost(computeMonthlyCost(db, ["identify_shop"], now)),
      callsToday: countCallsToday(db, now),
      callsPerDay: maximumCallsPerDay,
    },
  };
};
