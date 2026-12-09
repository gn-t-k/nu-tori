export type EstimationSchedule = { scheduleId: string; dueAt: Date } & (
  | { progress: "cancelled" }
  | { progress: "waiting" | "deferred" | "held" }
  | { progress: "estimating" | "estimated" | "no_dishes" | "abandoned"; estimationId: string }
);
