import { match } from "ts-pattern";
import type { EstimationSchedule } from "../estimation-schedule";
import type { ScheduledEstimationStatus } from "../scheduled-estimation-status";
import { sortSchedulesNewestFirst } from "../sort-schedules-newest-first";

export const computeEstimationStatus = (
  schedules: readonly EstimationSchedule[],
): ScheduledEstimationStatus | undefined => {
  const [newest, previous] = sortSchedulesNewestFirst(schedules.filter(isActive));
  if (newest === undefined) {
    return undefined;
  }
  return match(newest.progress)
    .returnType<ScheduledEstimationStatus>()
    .with("waiting", () =>
      previous?.progress === "deferred" ? "deferred_to_next_day" : "estimating",
    )
    .with("deferred", () => "deferred_to_next_day")
    .with("held", () => "awaiting_subscription")
    .with("estimating", () => "estimating")
    .with("estimated", () => "estimated")
    .with("no_dishes", () => "no_dishes")
    .with("abandoned", () => "failed")
    .exhaustive();
};

const isActive = (
  schedule: EstimationSchedule,
): schedule is Exclude<EstimationSchedule, { progress: "cancelled" }> =>
  schedule.progress !== "cancelled";
