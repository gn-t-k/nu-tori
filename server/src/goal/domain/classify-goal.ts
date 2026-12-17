import type { Goal, GoalWeightChange } from "./goal";
import type { WeightChangeDirection } from "./weight-change-direction";

// 減量か増量かは、目標体重と開始の日の体重の傾向の大小で決める（#523 の設計判断 30）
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
