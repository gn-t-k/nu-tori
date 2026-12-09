import type { RecordChangeWrites } from "../../domain/record-change-writes";
import type { RecordId } from "../../domain/record-id";
import type { GoalStore } from "./goal-store";
import type { GoalAchievement } from "./goal";

export const writeGoalAchievement = (
  goalStore: GoalStore,
  addChange: RecordChangeWrites["addChange"],
  { goalId, achievement }: { goalId: RecordId; achievement: GoalAchievement },
): void => {
  const goal = goalStore.find(goalId);
  if (goal?.weightChange === undefined) {
    throw new Error("達成を書く目標が、減量・増量の目標ではない");
  }
  if (goal.achievement !== undefined) {
    throw new Error("達成した目標に、達成をもう一度書こうとした");
  }
  if (goal.closure !== undefined) {
    throw new Error("閉じた目標に達成を書こうとした");
  }
  if (
    goal.deadlineConfirmation !== undefined &&
    achievement.achievedOn <= goal.weightChange.deadlineOn
  ) {
    throw new Error("期限の日の結果を確定したあとに、期限の日以前の日を達成した日にしようとした");
  }
  goalStore.insertAchievement({ ...achievement, goalId });
  addChange({ recordType: "goal", recordId: goalId });
};
