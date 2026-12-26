import type { RecordId } from "../../domain/record-id";
import type { MealStore } from "../../meal/domain/meal-store";

export const findMealEstimationTrigger = (store: MealStore, mealId: RecordId): "photo" | "text" =>
  store.find(mealId)?.entryMethod === "written" ? "text" : "photo";
