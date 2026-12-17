import type { RecordId } from "../../domain/record-id";

export type DailyGuide = {
  id: RecordId;
  goalId: RecordId;
  expenditureEstimateId: RecordId;
  effectiveOn: string;
  energyKcal: number;
  proteinG: number;
  fatG: number;
  carbohydrateG: number;
  limitHits: DailyGuideLimitType[];
};

export const dailyGuideLimitTypes = ["weekly_change", "required_pace", "minimum_energy"] as const;

export type DailyGuideLimitType = (typeof dailyGuideLimitTypes)[number];

export const dailyGuideMainReasons = ["expenditure_change", "balance_change"] as const;

export type DailyGuideMainReason = (typeof dailyGuideMainReasons)[number];
