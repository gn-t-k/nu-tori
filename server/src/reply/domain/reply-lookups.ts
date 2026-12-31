import type { NutrientSummary, NutrientSummaryQuery } from "../../meal/domain/summarize-nutrients";
import type { FoundShopItems } from "./find-shop-items";
import type { ShopMenuQuery } from "./list-shop-menu";
import type { MealRepeatAnswer, MealRepeatQuery } from "./plan-meal-repeat";
import type { MealSearchQuery, MealSearchResult } from "../../meal/domain/search-meals";
import type { IntakeSummary, IntakeSummaryQuery } from "../../meal/domain/summarize-intake";
import type {
  WeightHistory,
  WeightHistoryQuery,
} from "../../weight-trend/domain/summarize-weight-history";

export type ReplyLookups = {
  repeatMeal: (query: MealRepeatQuery) => MealRepeatAnswer;
  searchMeals: (query: MealSearchQuery) => MealSearchResult;
  summarizeIntake: (query: IntakeSummaryQuery) => IntakeSummary;
  summarizeNutrients: (query: NutrientSummaryQuery) => NutrientSummary;
  readWeightHistory: (query: WeightHistoryQuery) => WeightHistory;
  findShopItems: ((query: ShopMenuQuery) => Promise<FoundShopItems>) | undefined;
};
