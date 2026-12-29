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
  readWeightHistory: (query: WeightHistoryQuery) => WeightHistory;
  // 外食サーバーを使わない環境では undefined で、AI に店のツールを渡さない
  findShopItems: ((query: ShopMenuQuery) => Promise<FoundShopItems>) | undefined;
};
