import { generateRecordId } from "../../../domain/record-id";

export const retryMealEstimationWrite = (
  mealId: string,
): { id: string; type: "retry_meal_estimation"; mealId: string } => ({
  id: generateRecordId(),
  type: "retry_meal_estimation",
  mealId,
});
