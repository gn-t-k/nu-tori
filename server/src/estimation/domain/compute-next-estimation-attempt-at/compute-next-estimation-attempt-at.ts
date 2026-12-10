import { computeNextAttemptAt } from "../../../domain/compute-next-attempt-at";
import { estimationAttemptTimeLimitMs } from "../estimation-attempt-time-limit-ms";
import type { EstimationAttempt } from "../estimation-store";

export const computeNextEstimationAttemptAt = (attempts: readonly EstimationAttempt[]): Date =>
  computeNextAttemptAt(attempts, estimationAttemptTimeLimitMs);
