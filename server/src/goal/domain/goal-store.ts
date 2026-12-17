import type { RecordId } from "../../domain/record-id";
import type { DecidedGoal, Goal, GoalAchievement, GoalDeadlineConfirmation } from "./goal";

export type GoalStore = {
  find: (id: RecordId) => Goal | undefined;
  findAll: () => Goal[];
  findCurrent: () => Goal | undefined;
  findClosedBy: (nextGoalId: RecordId) => Goal | undefined;
  findByDecisionRequest: (requestId: string) => Goal | undefined;
  insert: (goal: DecidedGoal) => void;
  insertClosure: (closure: { goalId: RecordId; nextGoalId: RecordId }) => void;
  insertDecisionReceipt: (receipt: { requestId: string; goalId: RecordId }) => void;
  insertPostDeadlineMaintenance: (goalId: RecordId) => void;
  insertAchievement: (achievement: GoalAchievement & { goalId: RecordId }) => void;
  insertDeadlineConfirmation: (
    confirmation: GoalDeadlineConfirmation & { goalId: RecordId },
  ) => void;
};
