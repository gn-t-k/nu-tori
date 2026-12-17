import type { RecordId } from "../../domain/record-id";

export type Goal = {
  id: RecordId;
  startedOn: string;
  startingWeightTrendKg: number;
  targetWeightKg: number;
  decidedAt: Date;
  timeZone: string;
  weightChange: GoalWeightChange | undefined;
  achievement: GoalAchievement | undefined;
  deadlineConfirmation: GoalDeadlineConfirmation | undefined;
  closure: GoalClosure | undefined;
};

export type DecidedGoal = Omit<Goal, "achievement" | "deadlineConfirmation" | "closure">;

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
