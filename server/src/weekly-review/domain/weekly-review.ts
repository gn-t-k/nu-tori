import type { RecordId } from "../../domain/record-id";
import type { DailyGuideMainReason } from "../../daily-guide/domain/daily-guide";

export type WeeklyReview = {
  id: RecordId;
  effectiveOn: string;
  reviewedAt: Date;
  timeZone: string;
  outcome: WeeklyReviewDeferral | WeeklyReviewResult;
};

export type WeeklyReviewDeferral = {
  type: "deferred";
  reason: WeeklyReviewDeferralReason;
  goalId: RecordId;
};

export type WeeklyReviewResult = {
  type: "reviewed";
  expenditureEstimateId: RecordId;
  dailyGuideId: RecordId;
  mainReason: DailyGuideMainReason;
};

export const weeklyReviewDeferralReasons = [
  "subscription_expired",
  "goal_rest",
  "within_first_week",
  "no_weight",
  "few_meal_records",
] as const;

export type WeeklyReviewDeferralReason = (typeof weeklyReviewDeferralReasons)[number];
