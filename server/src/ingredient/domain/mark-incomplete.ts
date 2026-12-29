import type { NutrientAmount } from "./nutrient-amount";

export const markIncomplete = (amount: NutrientAmount): NutrientAmount =>
  amount.type === "exactly" ? { type: "at_least", value: amount.value } : amount;
