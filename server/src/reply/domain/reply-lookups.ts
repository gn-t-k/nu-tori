import type { FoodQuery, FoundFoods } from "../../domain/food-composition/find-foods";
import type {
  NutrientSummary,
  NutrientSummaryQuery,
  SummarizedNutrientName,
} from "../../meal/domain/summarize-nutrients";
import type { FoundShopItems } from "./find-shop-items";
import type { ShopMenuQuery } from "./list-shop-menu";
import type { MealSearchQuery, MealSearchResult } from "../../meal/domain/search-meals";
import type { IntakeSummary, IntakeSummaryQuery } from "../../meal/domain/summarize-intake";
import type {
  WeightHistory,
  WeightHistoryQuery,
} from "../../weight-trend/domain/summarize-weight-history";

export type ReplyLookups = {
  searchMeals: (query: MealSearchQuery) => MealSearchResult;
  summarizeIntake: (query: IntakeSummaryQuery) => IntakeSummary;
  summarizeNutrients: (query: NutrientSummaryQuery) => NutrientSummary;
  readWeightHistory: (query: WeightHistoryQuery) => WeightHistory;
  findFoods: (query: {
    foods: readonly FoodQuery[];
    nutrients: readonly SummarizedNutrientName[];
  }) => FoundFoods[];
  findShopItems: ((query: ShopMenuQuery) => Promise<FoundShopItems>) | undefined;
};
