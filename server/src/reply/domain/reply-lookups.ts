import type { MealSearchQuery, MealSearchResult } from "../../meal/domain/search-meals";

export type ReplyLookups = {
  searchMeals: (query: MealSearchQuery) => MealSearchResult;
};
