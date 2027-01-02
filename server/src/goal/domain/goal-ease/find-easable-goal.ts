import { countDaysBetween } from "../../../domain/count-days-between";
import { classifyGoal } from "../classify-goal";
import type { Goal } from "../goal";
import { isRestUnfinished } from "../goal-rest";
import type { WeightChangeDirection } from "../weight-change-direction";

export type EasableGoal = {
  goal: Goal;
  direction: WeightChangeDirection;
  deadlineOn: string;
  canRest: boolean;
};

export const findEasableGoal = (
  goal: Goal | undefined,
  startedOn: string,
): EasableGoal | undefined => {
  if (goal === undefined) {
    return undefined;
  }
  const classified = classifyGoal(goal);
  if (
    classified.direction === "maintain" ||
    goal.closure !== undefined ||
    goal.achievement !== undefined ||
    goal.deadlineConfirmation !== undefined ||
    goal.rests.some((rest) => isRestUnfinished(rest, startedOn))
  ) {
    return undefined;
  }
  const { deadlineOn } = classified.weightChange;
  const daysToDeadline = countDaysBetween(startedOn, deadlineOn);
  return daysToDeadline <= 0
    ? undefined
    : {
        goal,
        direction: classified.direction,
        deadlineOn,
        canRest: daysToDeadline >= minimumDaysToDeadlineForRest,
      };
};

// 休みの記録で見直しを見送る2週間のうちに期限が来ないようにする
const minimumDaysToDeadlineForRest = 14;
