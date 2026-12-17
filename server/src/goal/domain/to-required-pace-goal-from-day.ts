import type { RequiredPaceGoal } from "../../daily-guide/domain/compute-required-pace";
import { countDaysInclusive } from "./accepted-deadline/count-days-inclusive";
import { classifyGoal } from "./classify-goal";
import type { Goal } from "./goal";

export const toRequiredPaceGoalFromDay = (
  goal: Pick<Goal, "startingWeightTrendKg" | "targetWeightKg" | "weightChange">,
  { firstDay, weightTrendKg }: { firstDay: string; weightTrendKg: number },
): RequiredPaceGoal => {
  const classified = classifyGoal(goal);
  if (classified.direction === "maintain") {
    return { direction: "maintain", targetWeightKg: goal.targetWeightKg, weightTrendKg };
  }
  return {
    direction: classified.direction,
    goalStartingWeightTrendKg: goal.startingWeightTrendKg,
    targetWeightKg: goal.targetWeightKg,
    weightTrendKg,
    daysToDeadline: countDaysInclusive(firstDay, classified.weightChange.deadlineOn),
  };
};
