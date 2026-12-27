import { generateRecordId, type RecordId } from "../../domain/record-id";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import type { EstimationWrites } from "./estimation-writes";
import type { IngredientAddition } from "./ingredient-addition";

export const scheduleDishEstimation = (
  writes: EstimationWrites,
  dish: {
    id: RecordId;
    mealSentTimeZone: string;
    addition: IngredientAddition | undefined;
  },
  receivedAt: Date,
  timeZone: string | undefined,
): void => {
  writes.scheduleDish({
    id: generateRecordId(),
    dishId: dish.id,
    addition: dish.addition,
    dueAt: receivedAt,
    countedOn: computeCalendarDayInTimeZone(receivedAt, timeZone ?? dish.mealSentTimeZone),
  });
};
