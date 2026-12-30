import type { RecordId } from "../../domain/record-id";
import type { MealStore } from "./meal-store";

export type CorrectedMealInput = "photo" | "read_by_plugin";

// 相手の AI の見立ての直しを、サーバーの推定の精度に混ぜない
export const findCorrectedMealInput = (
  store: Pick<MealStore, "find">,
  mealId: RecordId,
): CorrectedMealInput =>
  store.find(mealId)?.entryMethod === "read_by_plugin" ? "read_by_plugin" : "photo";
