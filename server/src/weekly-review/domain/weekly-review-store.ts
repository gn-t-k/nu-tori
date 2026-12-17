import type { DailyGuideMainReason } from "../../daily-guide/domain/daily-guide";
import type { RecordId } from "../../domain/record-id";
import type { ExpenditureDeviationDirection } from "../../expenditure-estimate/domain/expenditure-estimate";
import type { WeeklyReview, WeeklyReviewDeferral } from "./weekly-review";

export type WeeklyReviewStore = {
  find: (id: RecordId) => WeeklyReview | undefined;
  findLatest: () => WeeklyReview | undefined;
  findLatestEffectiveOnOrBefore: (calendarDay: string) => WeeklyReview | undefined;
  countReviews: () => number;
  findReviewHistory: () => { effectiveOn: string; type: "deferred" | "reviewed" }[];
  insert: (review: Omit<WeeklyReview, "outcome">) => void;
  insertDeferral: (
    deferral: Omit<WeeklyReviewDeferral, "type"> & { weeklyReviewId: RecordId },
  ) => void;
  insertReviewedExpenditureEstimate: (reviewed: {
    expenditureEstimateId: RecordId;
    weeklyReviewId: RecordId;
    deviationDirection: ExpenditureDeviationDirection;
  }) => void;
  insertReviewedDailyGuide: (reviewed: {
    dailyGuideId: RecordId;
    mainReason: DailyGuideMainReason;
  }) => void;
};
