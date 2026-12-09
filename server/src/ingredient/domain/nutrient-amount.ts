export type NutrientAmount =
  | { type: "exactly"; value: number }
  | { type: "at_least"; value: number }
  | { type: "unknown" };
