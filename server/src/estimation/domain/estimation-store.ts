import type { RecordId } from "../../domain/record-id";
import type { EstimationEvents } from "./estimation-events";
import type { EstimationTarget } from "./estimation-target";

export type EstimationStore = {
  countEstimationsCountedOn: (countedOn: string) => number;
  findContinuingEstimations: () => {
    estimationId: string;
    target: EstimationTarget;
    attempts: EstimationAttempt[];
  }[];
  findTargetOfEstimation: (estimationId: string) => EstimationTarget | undefined;
  findOngoingEstimationIdOfMeal: (mealId: RecordId) => string | undefined;
  findAttempts: (estimationId: string) => EstimationAttempt[];
};

export type EstimationAttempt = {
  attemptedAt: Date;
  ended: Pick<EstimationEvents["attemptResult"], "endedAt" | "conclusion"> | undefined;
};
