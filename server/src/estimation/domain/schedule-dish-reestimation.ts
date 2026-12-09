import { generateRecordId, type RecordId } from "../../domain/record-id";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { findLatestValidTimeZone } from "../../domain/find-latest-valid-time-zone";
import type { LatestTimeZoneStore } from "../../domain/latest-time-zone-store";
import type { EstimationWrites } from "./estimation-writes";

export const scheduleDishReestimation = (
  stores: { latestTimeZone: LatestTimeZoneStore },
  writes: EstimationWrites,
  dish: { id: RecordId; mealSentTimeZone: string },
  receivedAt: Date,
): void => {
  writes.scheduleDish({
    id: generateRecordId(),
    dishId: dish.id,
    dueAt: receivedAt,
    countedOn: computeCalendarDayInTimeZone(
      receivedAt,
      findLatestValidTimeZone(stores.latestTimeZone) ?? dish.mealSentTimeZone,
    ),
  });
};
