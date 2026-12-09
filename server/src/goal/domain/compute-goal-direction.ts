import { classifyGoal } from "./classify-goal";
import type { GoalDirection } from "./goal-direction";

export const computeGoalDirection = (goal: Parameters<typeof classifyGoal>[0]): GoalDirection =>
  classifyGoal(goal).direction;
