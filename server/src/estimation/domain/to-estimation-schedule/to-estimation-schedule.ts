import type { EstimationSchedule } from "../estimation-schedule";

export type EstimationScheduleEvents = {
  scheduleId: string;
  dueAt: Date;
  cancellation: string | null;
  deferral: string | null;
  hold: string | null;
  estimation: string | null;
  completion: "estimated" | "no_dishes" | null;
  abandonment: string | null;
};

export const toEstimationSchedule = ({
  scheduleId,
  dueAt,
  cancellation,
  deferral,
  hold,
  estimation,
  completion,
  abandonment,
}: EstimationScheduleEvents): EstimationSchedule => {
  const schedule = { scheduleId, dueAt };
  if (cancellation !== null) {
    return { ...schedule, progress: "cancelled" };
  }
  if (deferral !== null) {
    return { ...schedule, progress: "deferred" };
  }
  if (hold !== null) {
    return { ...schedule, progress: "held" };
  }
  if (estimation === null) {
    return { ...schedule, progress: "waiting" };
  }
  return {
    ...schedule,
    progress: completion ?? (abandonment === null ? "estimating" : "abandoned"),
    estimationId: estimation,
  };
};
