import type { DailyGuideAmounts } from "../../daily-guide/domain/daily-guide-amounts";
import type { RecordId } from "../../domain/record-id";

export type GoalRest = RestedDays & {
  id: RecordId;
  dailyGuide: DailyGuideAmounts;
};

// startedOn から resumesOn の前の日まで。同じ日なら、始めた日に終えた0日の休み
export type RestedDays = { startedOn: string; resumesOn: string };

export const goalRestLengths = [7, 14] as const;

export type GoalRestLength = (typeof goalRestLengths)[number];

export const isRestedOn = ({ startedOn, resumesOn }: RestedDays, calendarDay: string): boolean =>
  startedOn <= calendarDay && calendarDay < resumesOn;

export const isRestUnfinished = (
  { startedOn, resumesOn }: RestedDays,
  calendarDay: string,
): boolean => startedOn < resumesOn && calendarDay < resumesOn;
