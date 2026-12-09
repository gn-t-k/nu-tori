import { generateRecordId, type RecordId } from "../../domain/record-id";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import type { EstimationWrites } from "./estimation-writes";

export const scheduleDishReestimation = (
  writes: EstimationWrites,
  dish: { id: RecordId; mealSentTimeZone: string },
  receivedAt: Date,
  latestTimeZone: string | undefined,
): void => {
  writes.scheduleDish({
    id: generateRecordId(),
    dishId: dish.id,
    dueAt: receivedAt,
    countedOn: computeCalendarDayInTimeZone(receivedAt, latestTimeZone ?? dish.mealSentTimeZone),
  });
};
