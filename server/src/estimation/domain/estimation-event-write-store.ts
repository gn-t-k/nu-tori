import type { RecordId } from "../../domain/record-id";
import type { EstimationEvents } from "./estimation-events";

export type EstimationEventWriteStore = {
  insertMealSchedule: (schedule: EstimationEvents["schedule"]) => void;
  insertDishSchedule: (schedule: EstimationEvents["dishSchedule"]) => void;
  removeIngredientAdditions: (dishId: RecordId) => void;
  insertDeferral: (deferral: EstimationEvents["deferral"]) => void;
  insertHold: (hold: EstimationEvents["hold"]) => void;
  insertEstimation: (estimation: EstimationEvents["estimation"]) => void;
  insertAttempt: (attempt: EstimationEvents["attempt"]) => void;
  insertAttemptResult: (attemptResult: EstimationEvents["attemptResult"]) => void;
  insertCompletion: (completion: EstimationEvents["completion"]) => void;
  insertAbandonment: (abandonment: EstimationEvents["abandonment"]) => void;
  insertMealEatenAtEstimation: (estimation: EstimationEvents["mealEatenAtEstimation"]) => void;
  insertCreatedMeal: (createdMeal: EstimationEvents["createdMeal"]) => void;
};
