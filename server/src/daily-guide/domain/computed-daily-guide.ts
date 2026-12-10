import type { DailyGuideLimitType, DailyGuideMainReason } from "./daily-guide";
import type { DailyGuideAmounts } from "./daily-guide-amounts";

export type ComputedDailyGuide = DailyGuideAmounts & {
  limitHits: Exclude<DailyGuideLimitType, "weekly_change">[];
};

export type ComputedReviewedDailyGuide = DailyGuideAmounts & {
  limitHits: DailyGuideLimitType[];
  mainReason: DailyGuideMainReason;
};
