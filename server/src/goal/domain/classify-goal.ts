import type { Goal, GoalWeightChange } from "./goal";
import type { WeightChangeDirection } from "./weight-change-direction";

export const classifyGoal = (
  goal: Pick<Goal, "startingWeightTrendKg" | "targetWeightKg" | "weightChange">,
):
  | { direction: "maintain" }
  | { direction: WeightChangeDirection; weightChange: GoalWeightChange } => {
  if (goal.weightChange === undefined) {
    return { direction: "maintain" };
  }
  return {
    direction: goal.targetWeightKg < goal.startingWeightTrendKg ? "lose" : "gain",
    weightChange: goal.weightChange,
  };
};
