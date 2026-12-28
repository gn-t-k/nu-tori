import type { EstimationSchedule } from "./estimation-schedule";
import { sortSchedulesNewestFirst } from "./sort-schedules-newest-first";

export const findReceivedAtOfEstimation = (
  schedules: readonly EstimationSchedule[],
  estimationId: string,
): Date => {
  const own = schedules.find(
    (schedule) => "estimationId" in schedule && schedule.estimationId === estimationId,
  );
  if (own === undefined) {
    throw new Error(`推定を始めた予定が無い: ${estimationId}`);
  }
  return findReceivedAtOfSchedule(schedules, own.scheduleId);
};

const findReceivedAtOfSchedule = (
  schedules: readonly EstimationSchedule[],
  scheduleId: string,
): Date => {
  const sorted = sortSchedulesNewestFirst(schedules);
  const ownIndex = sorted.findIndex((schedule) => schedule.scheduleId === scheduleId);
  const own = sorted[ownIndex];
  if (own === undefined) {
    throw new Error(`予定が無い: ${scheduleId}`);
  }
  let receivedAt = own.dueAt;
  for (const previous of sorted.slice(ownIndex + 1)) {
    if (previous.progress !== "deferred" && previous.progress !== "held") {
      break;
    }
    receivedAt = previous.dueAt;
  }
  return receivedAt;
};
