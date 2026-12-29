import type { MealSearchQuery, MealSearchResult } from "../../meal/domain/search-meals";
import type { IntakeSummary, IntakeSummaryQuery } from "../../meal/domain/summarize-intake";
import type {
  WeightHistory,
  WeightHistoryQuery,
} from "../../weight-trend/domain/summarize-weight-history";

export type ReplyLookups = {
  searchMeals: (query: MealSearchQuery) => MealSearchResult;
  summarizeIntake: (query: IntakeSummaryQuery) => IntakeSummary;
  readWeightHistory: (query: WeightHistoryQuery) => WeightHistory;
};
