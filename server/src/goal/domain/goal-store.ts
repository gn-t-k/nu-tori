import type { RecordId } from "../../domain/record-id";
import type { DailyGuideAmounts } from "../../daily-guide/domain/daily-guide-amounts";
import type { GoalRestLength } from "./goal-rest";
import type { DecidedGoal, Goal, GoalAchievement, GoalDeadlineConfirmation } from "./goal";

export type GoalStore = {
  find: (id: RecordId) => Goal | undefined;
  findAll: () => Goal[];
  findCurrent: () => Goal | undefined;
  findClosedBy: (nextGoalId: RecordId) => Goal | undefined;
  findByDecisionRequest: (requestId: string) => Goal | undefined;
  findByRest: (restId: RecordId) => Goal | undefined;
  findByRestRequest: (requestId: string) => Goal | undefined;
  hasRestEnding: (restId: RecordId) => boolean;
  insert: (goal: DecidedGoal) => void;
  insertClosure: (closure: { goalId: RecordId; nextGoalId: RecordId }) => void;
  insertDecisionReceipt: (receipt: { requestId: string; goalId: RecordId }) => void;
  insertPostDeadlineMaintenance: (goalId: RecordId) => void;
  insertAchievement: (achievement: GoalAchievement & { goalId: RecordId }) => void;
  insertDeadlineConfirmation: (
    confirmation: GoalDeadlineConfirmation & { goalId: RecordId },
  ) => void;
  insertRest: (rest: StartedGoalRest) => void;
  insertRestEnding: (ending: GoalRestEnding) => void;
};

export type StartedGoalRest = {
  id: RecordId;
  requestId: string;
  goalId: RecordId;
  startedOn: string;
  days: GoalRestLength;
  dailyGuide: DailyGuideAmounts;
  decidedAt: Date;
  timeZone: string;
};

export type GoalRestEnding = {
  goalRestId: RecordId;
  endedOn: string;
  endedAt: Date;
  timeZone: string;
};
