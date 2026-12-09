import type { RecordId } from "../../domain/record-id";
import type { DistributivePick } from "../../domain/distributive-pick";
import type { EstimationAttemptOutcome } from "./estimation-attempt-outcome";

export type EstimationEvents = {
  schedule: { id: string; mealId: RecordId; dueAt: Date; countedOn: string };
  dishSchedule: { id: string; dishId: RecordId; dueAt: Date; countedOn: string };
  deferral: { scheduleId: string; deferredAt: Date };
  hold: { scheduleId: string; heldAt: Date };
  estimation: { id: string; scheduleId: string; startedAt: Date };
  attempt: { id: string; estimationId: string; attemptedAt: Date };
  attemptResult: {
    attemptId: string;
    endedAt: Date;
    conclusion: DistributivePick<EstimationAttemptOutcome, "result" | "errorType">;
  };
  completion: { estimationId: string; completedAt: Date; result: "estimated" | "no_dishes" };
  abandonment: { estimationId: string; abandonedAt: Date };
  mealEatenAtEstimation: { estimationId: string; eatenAt: Date };
  createdMeal: { mealId: RecordId; estimationId: string };
};
