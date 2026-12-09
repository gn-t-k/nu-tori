import { match } from "ts-pattern";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { findLatestValidTimeZone } from "../../domain/find-latest-valid-time-zone";
import { generateRecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { isSubscriptionExpired } from "../../subscription-status/domain/is-subscription-expired";
import { readSubscriptionStatus } from "../../subscription-status/domain/read-subscription-status";
import type { EstimationTarget } from "./estimation-target";
import type { EstimationWrites } from "./estimation-writes";

// 保留した推定を再開する（#647 の「推定と返事」の「再開」）
export const resumeHeldEstimations = (
  stores: Pick<
    RecordKindStores,
    "estimationSchedule" | "latestTimeZone" | "meal" | "subscriptionStatus"
  >,
  writes: EstimationWrites,
  now: Date,
): EstimationTarget[] => {
  const heldTargets = stores.estimationSchedule.findHeldTargets();
  if (heldTargets.length === 0) {
    return [];
  }
  const status = readSubscriptionStatus(stores.subscriptionStatus);
  const latestTimeZone = findLatestValidTimeZone(stores.latestTimeZone);
  const resumed: EstimationTarget[] = [];
  for (const target of heldTargets) {
    const meal = stores.meal.find(target.mealId);
    if (meal === undefined) {
      throw new Error(`保留した予定につながっている食事が無い: ${target.mealId}`);
    }
    const countedOn = computeCalendarDayInTimeZone(now, latestTimeZone ?? meal.sentTimeZone);
    if (isSubscriptionExpired(status, { countedOn, at: now })) {
      continue;
    }
    const schedule = { id: generateRecordId(), dueAt: now, countedOn };
    match(target)
      .with({ type: "meal" }, ({ mealId }) => {
        writes.scheduleMeal({ ...schedule, mealId });
      })
      .with({ type: "dish" }, ({ dishId }) => {
        writes.scheduleDish({ ...schedule, dishId });
      })
      .exhaustive();
    resumed.push(target);
  }
  return resumed;
};
