import { match } from "ts-pattern";
import type { EstimationAttempt } from "./estimation-store";
import type { EstimationTarget } from "./estimation-target";

const maximumMealAttempts = 3;
const maximumDishAttempts = 7;

export const hasExhaustedEstimationAttempts = (
  target: EstimationTarget,
  attempts: readonly EstimationAttempt[],
): boolean =>
  match(target)
    .with({ type: "meal" }, () => attempts.length >= maximumMealAttempts)
    .with(
      { type: "dish" },
      () =>
        attempts.length >= maximumDishAttempts ||
        attempts.at(-1)?.ended?.conclusion.result === "bad_request",
    )
    .exhaustive();
