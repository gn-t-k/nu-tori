import type { MealEntryMethod } from "./meal-entry-method";

export type MealReceivedEntry =
  | { entryMethod: Exclude<MealEntryMethod, "usual_dish"> }
  | { entryMethod: "usual_dish"; dishCount: number };
