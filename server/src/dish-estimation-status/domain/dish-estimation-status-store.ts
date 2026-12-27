import type { RecordId } from "../../domain/record-id";
import type { DishEstimationSchedule } from "./dish-estimation-schedule";

export type DishEstimationStatusStore = {
  findSchedulesOfDish: (dishId: RecordId) => DishEstimationSchedule[];
  findLatestIngredientEnteredAt: (dishId: RecordId) => Date | undefined;
};
