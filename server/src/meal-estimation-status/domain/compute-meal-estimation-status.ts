import type { RecordId } from "../../domain/record-id";
import { computeEstimationStatus } from "../../estimation/domain/compute-estimation-status";
import type { MealEstimationStatus } from "./meal-estimation-status";
import type { MealEstimationStatusStore } from "./meal-estimation-status-store";

// いつもの料理から写した食事は推定しないが、料理と材料が決まっているので推定できたとする。
// 推定の予定や完了の行を書くと推定の回数と観測に混ざるので、入口から出す（#1254 の Schema changes）
export const computeMealEstimationStatus = (
  store: MealEstimationStatusStore,
  mealId: RecordId,
): MealEstimationStatus =>
  store.isUsualDishMeal(mealId)
    ? "estimated"
    : (computeEstimationStatus(store.findSchedulesOfMeal(mealId)) ?? "awaiting_photos");
