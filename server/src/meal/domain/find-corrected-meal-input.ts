import type { RecordId } from "../../domain/record-id";
import type { MealStore } from "./meal-store";

export type CorrectedMealInput = "photo" | "plugin";

// 相手の AI の見立ての直しを、サーバーの推定の精度に混ぜない
export const findCorrectedMealInput = (
  store: Pick<MealStore, "find">,
  mealId: RecordId,
): CorrectedMealInput => (store.find(mealId)?.entryMethod === "plugin" ? "plugin" : "photo");
