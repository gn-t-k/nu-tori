import type { RecordId } from "../../domain/record-id";
import type { EstimationSchedule } from "../../estimation/domain/estimation-schedule";

export type DishEstimationStatusStore = {
  findSchedulesOfDish: (dishId: RecordId) => EstimationSchedule[];
};
