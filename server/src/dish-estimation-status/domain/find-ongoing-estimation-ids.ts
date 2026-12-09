import type { EstimationSchedule } from "../../estimation/domain/estimation-schedule";

export const findOngoingEstimationIds = (schedules: readonly EstimationSchedule[]): string[] =>
  schedules.flatMap((schedule) =>
    schedule.progress === "estimating" ? [schedule.estimationId] : [],
  );
