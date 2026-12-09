import type { WeightTrend } from "../../../weight-trend/domain/weight-trend";
import { classifyGoal } from "../classify-goal";
import type { Goal } from "../goal";

export type AchievementGoal = Pick<
  Goal,
  | "startedOn"
  | "startingWeightTrendKg"
  | "targetWeightKg"
  | "weightChange"
  | "achievement"
  | "deadlineConfirmation"
  | "closure"
>;

export const findAchievedDay = ({
  goal,
  weightTrend,
}: {
  goal: AchievementGoal;
  weightTrend: WeightTrend;
}): string | undefined => {
  if (goal.achievement !== undefined) {
    return goal.achievement.achievedOn;
  }
  const classified = classifyGoal(goal);
  if (classified.direction === "maintain") {
    return undefined;
  }
  const {
    direction,
    weightChange: { deadlineOn },
  } = classified;
  const isSearched = (calendarDay: string) =>
    goal.startedOn <= calendarDay &&
    (goal.closure === undefined || calendarDay < goal.closure.endedOn) &&
    (goal.deadlineConfirmation === undefined || deadlineOn < calendarDay);
  return weightTrend.find(
    ({ calendarDay, trendKg }) =>
      isSearched(calendarDay) &&
      (direction === "lose" ? trendKg <= goal.targetWeightKg : trendKg >= goal.targetWeightKg),
  )?.calendarDay;
};
