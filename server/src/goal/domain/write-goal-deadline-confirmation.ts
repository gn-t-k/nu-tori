import type { RecordChangeWrites } from "../../domain/record-change-writes";
import type { RecordId } from "../../domain/record-id";
import type { GoalStore } from "./goal-store";
import type { GoalDeadlineConfirmation } from "./goal";

export const writeGoalDeadlineConfirmation = (
  goalStore: GoalStore,
  addChange: RecordChangeWrites["addChange"],
  { goalId, confirmation }: { goalId: RecordId; confirmation: GoalDeadlineConfirmation },
): void => {
  const goal = goalStore.find(goalId);
  if (goal?.weightChange === undefined) {
    throw new Error("期限の日を確定する目標が、減量・増量の目標ではない");
  }
  if (goal.deadlineConfirmation !== undefined) {
    throw new Error("期限の日を確定した目標を、もう一度確定しようとした");
  }
  goalStore.insertDeadlineConfirmation({ ...confirmation, goalId });
  addChange({ recordType: "goal", recordId: goalId });
};
