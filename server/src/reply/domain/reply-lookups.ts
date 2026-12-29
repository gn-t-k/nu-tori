import type { MealSearchQuery, MealSearchResult } from "../../meal/domain/search-meals";

// 返事を作る AI が、自分の判断で調べられる記録。読むだけで、変えない
export type ReplyLookups = {
  searchMeals: (query: MealSearchQuery) => MealSearchResult;
};
