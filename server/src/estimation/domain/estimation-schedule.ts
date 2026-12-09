// 取り消しの行があるのは、#381 より前の料理の予定だけ
export type EstimationSchedule = { scheduleId: string; dueAt: Date } & (
  | { progress: "cancelled" }
  | { progress: "waiting" | "deferred" | "held" }
  | { progress: "estimating" | "estimated" | "no_dishes" | "abandoned"; estimationId: string }
);
