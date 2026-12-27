import type { RecordId } from "../../domain/record-id";
import type { DistributivePick } from "../../domain/distributive-pick";
import type { EstimationAttemptOutcome } from "./estimation-attempt-outcome";
import type { IngredientAddition } from "./ingredient-addition";

export type EstimationEvents = {
  schedule: { id: string; mealId: RecordId; dueAt: Date; countedOn: string };
  dishSchedule: {
    id: string;
    dishId: RecordId;
    dueAt: Date;
    countedOn: string;
    addition: IngredientAddition | undefined;
  };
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
