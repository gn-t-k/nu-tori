import type { RecordId } from "../../domain/record-id";
import type { GoalRest } from "./goal-rest";

export type Goal = {
  id: RecordId;
  startedOn: string;
  startingWeightTrendKg: number;
  targetWeightKg: number;
  decidedAt: Date;
  timeZone: string;
  weightChange: GoalWeightChange | undefined;
  rests: readonly GoalRest[];
  achievement: GoalAchievement | undefined;
  deadlineConfirmation: GoalDeadlineConfirmation | undefined;
  closure: GoalClosure | undefined;
};

export type DecidedGoal = Omit<Goal, "rests" | "achievement" | "deadlineConfirmation" | "closure">;

// 読んだ目標の deadlineOn は、決めた期限に、休んだ日数を足した期限（applyGoalRests）
export type GoalWeightChange = {
  deadlineOn: string;
  pacePlan: PacePlan;
};

export type GoalAchievement = {
  achievedOn: string;
  judgedAt: Date;
  timeZone: string;
};

export type GoalDeadlineConfirmation = {
  deadlineWeightTrendKg: number;
  confirmedAt: Date;
  timeZone: string;
};

export type GoalClosure = {
  endedOn: string;
  nextGoalId: RecordId;
  endReason: GoalEndReason;
};

export const goalEndReasons = ["switched", "moved_to_maintenance"] as const;

export type GoalEndReason = (typeof goalEndReasons)[number];

export const pacePlans = ["gentle", "standard", "hard", "custom"] as const;

export type PacePlan = (typeof pacePlans)[number];
