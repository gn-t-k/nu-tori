import type { EstimationSchedule } from "../../estimation/domain/estimation-schedule";
import type { IngredientAddition } from "../../estimation/domain/ingredient-addition";

export type DishEstimationSchedule = EstimationSchedule & {
  addition: IngredientAddition | undefined;
};
