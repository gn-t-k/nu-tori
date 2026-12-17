import { asc, count, desc, eq, lte, type SQL } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { dailyGuideTables } from "../../daily-guide/durable-object/daily-guide-tables";
import type { RecordId } from "../../domain/record-id";
import { expenditureEstimateTables } from "../../expenditure-estimate/durable-object/expenditure-estimate-tables";
import type { WeeklyReview } from "../domain/weekly-review";
import type { WeeklyReviewStore } from "../domain/weekly-review-store";
import { weeklyReviewTables } from "./weekly-review-tables";

const { weeklyReviews, deferredWeeklyReviews } = weeklyReviewTables;
const { reviewedExpenditureEstimates } = expenditureEstimateTables;
const { dailyGuides, reviewedDailyGuides } = dailyGuideTables;

export const createWeeklyReviewStore = (db: DrizzleSqliteDODatabase): WeeklyReviewStore => {
  const find = (id: RecordId): WeeklyReview | undefined => {
    const review = db.select().from(weeklyReviews).where(eq(weeklyReviews.id, id)).get();
    if (review === undefined) {
      return undefined;
    }
    const deferral = db
      .select({ reason: deferredWeeklyReviews.reason, goalId: deferredWeeklyReviews.goalId })
      .from(deferredWeeklyReviews)
      .where(eq(deferredWeeklyReviews.weeklyReviewId, id))
      .get();
    if (deferral !== undefined) {
      return { ...review, outcome: { type: "deferred", ...deferral } };
    }
    const result = db
      .select({
        expenditureEstimateId: reviewedExpenditureEstimates.expenditureEstimateId,
        dailyGuideId: dailyGuides.id,
        mainReason: reviewedDailyGuides.mainReason,
      })
      .from(reviewedExpenditureEstimates)
      .innerJoin(
        dailyGuides,
        eq(dailyGuides.expenditureEstimateId, reviewedExpenditureEstimates.expenditureEstimateId),
      )
      .innerJoin(reviewedDailyGuides, eq(reviewedDailyGuides.dailyGuideId, dailyGuides.id))
      .where(eq(reviewedExpenditureEstimates.weeklyReviewId, id))
      .get();
    if (result === undefined) {
      throw new Error(`見送りも見直しも無い週の見直し: ${id}`);
    }
    return { ...review, outcome: { type: "reviewed", ...result } };
  };
  const findLatestWhere = (condition: SQL | undefined): WeeklyReview | undefined => {
    const latest = db
      .select({ id: weeklyReviews.id })
      .from(weeklyReviews)
      .where(condition)
      .orderBy(desc(weeklyReviews.effectiveOn))
      .limit(1)
      .get();
    return latest === undefined ? undefined : find(latest.id);
  };
  return {
    find,
    findLatest: () => findLatestWhere(undefined),
    findLatestEffectiveOnOrBefore: (calendarDay) =>
      findLatestWhere(lte(weeklyReviews.effectiveOn, calendarDay)),
    countReviews: () => db.select({ count: count() }).from(weeklyReviews).get()?.count ?? 0,
    findReviewHistory: () =>
      db
        .select({
          effectiveOn: weeklyReviews.effectiveOn,
          expenditureEstimateId: reviewedExpenditureEstimates.expenditureEstimateId,
        })
        .from(weeklyReviews)
        .leftJoin(
          reviewedExpenditureEstimates,
          eq(reviewedExpenditureEstimates.weeklyReviewId, weeklyReviews.id),
        )
        .orderBy(asc(weeklyReviews.effectiveOn))
        .all()
        .map(({ effectiveOn, expenditureEstimateId }) => ({
          effectiveOn,
          type: expenditureEstimateId === null ? ("deferred" as const) : ("reviewed" as const),
        })),
    insert: (review) => {
      db.insert(weeklyReviews).values(review).run();
    },
    insertDeferral: (deferral) => {
      db.insert(deferredWeeklyReviews).values(deferral).run();
    },
    insertReviewedExpenditureEstimate: (reviewed) => {
      db.insert(reviewedExpenditureEstimates).values(reviewed).run();
    },
    insertReviewedDailyGuide: (reviewed) => {
      db.insert(reviewedDailyGuides).values(reviewed).run();
    },
  };
};
