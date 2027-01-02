import { match } from "ts-pattern";
import { computeReviewedDailyGuide } from "../../daily-guide/domain/compute-reviewed-daily-guide";
import type { RequiredPaceGoal } from "../../daily-guide/domain/compute-required-pace";
import { addDays } from "../../domain/add-days";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { countDaysBetween } from "../../domain/count-days-between";
import { isTimeZoneName } from "../../domain/is-time-zone-name";
import { millisecondsPerDay } from "../../domain/milliseconds-per-day";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { readRecordedEnergyIntakes } from "../../expenditure-estimate/domain/read-recorded-energy-intakes";
import type { RecordedEnergyIntake } from "../../expenditure-estimate/domain/recorded-energy-intake";
import type { Goal } from "../../goal/domain/goal";
import { planPostDeadlineMaintenance } from "../../goal/domain/plan-post-deadline-maintenance";
import { toRequiredPaceGoalFromDay } from "../../goal/domain/to-required-pace-goal-from-day";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import type { UsageEvent } from "../../domain/usage-event";
import { askMissingMeal } from "../../missing-meal-question/domain/ask-missing-meal";
import type { MissingMealAnswerOfSlots } from "../../missing-meal-question/domain/missing-meal-question";
import { readMissingMealAnswers } from "../../missing-meal-question/domain/read-missing-meal-answers";
import { isSubscriptionExpired } from "../../subscription-status/domain/is-subscription-expired";
import { readSubscriptionStatus } from "../../subscription-status/domain/read-subscription-status";
import { computeWeightTrend } from "../../weight-trend/domain/compute-weight-trend";
import { readDailyWeights } from "../../weight-trend/domain/read-daily-weights";
import { computeNextDayStart } from "../../estimation/domain/compute-next-day-start";
import { computeReviewedExpenditure } from "./compute-reviewed-expenditure";
import { findUnreviewedWeekMondays } from "./find-unreviewed-week-mondays";
import { countReviewedWeekMealDays } from "./count-reviewed-week-meal-days";
import { judgeReviewWeek, type ReviewWeekJudgement } from "./judge-review-week";
import type { InitialExpenditureSource } from "../../expenditure-estimate/domain/expenditure-estimate";
import type { WeeklyReviewDeferralReason } from "./weekly-review";
import { type WeeklyReviewToWrite, writeWeeklyReview } from "./write-weekly-review";

export type WeeklyReviewStores = Pick<
  RecordKindStores,
  | "weeklyReview"
  | "goal"
  | "expenditureEstimate"
  | "dailyGuide"
  | "weightRecord"
  | "firstSignIn"
  | "meal"
  | "mealEstimationStatus"
  | "dish"
  | "dishEstimationStatus"
  | "ingredient"
  | "subscriptionStatus"
  | "missingMealQuestion"
  | "latestAppVersion"
>;

// サブスクリプション切れで見送った週も見直した週に数え、買ったあとに見直さない（#647）
export const reviewUnreviewedWeeks = (
  writeRecordChanges: RecordChangeWriter,
  stores: WeeklyReviewStores,
  { timeZone, now }: { timeZone: string; now: Date },
): { reviewedWeekCount: number; usageEvents: UsageEvent[] } => {
  const reviewedNothing = { reviewedWeekCount: 0, usageEvents: [] };
  if (!isTimeZoneName(timeZone)) {
    return reviewedNothing;
  }
  const latestEstimate = stores.expenditureEstimate.findCurrent();
  const goals = stores.goal.findAll();
  const mondays = findUnreviewedWeekMondays({
    today: computeCalendarDayInTimeZone(now, timeZone),
    firstGoalStartedOn: goals
      .map(({ startedOn }) => startedOn)
      .toSorted()
      .at(0),
    latestReviewEffectiveOn: stores.weeklyReview.findLatest()?.effectiveOn,
    latestEstimateEffectiveOn: latestEstimate?.effectiveOn,
  });
  const firstMonday = mondays.at(0);
  if (firstMonday === undefined || latestEstimate === undefined) {
    return reviewedNothing;
  }
  const initialEstimate = stores.expenditureEstimate
    .findEffectiveOnOrBefore(latestEstimate.effectiveOn)
    .find(({ initialSource }) => initialSource !== undefined);
  const initialExpenditureSource = initialEstimate?.initialSource;
  const previousReviewCount = stores.weeklyReview.countReviews();
  const dailyWeights = readDailyWeights(stores.weightRecord);
  const firstReadMonday = stores.weeklyReview.findReviewHistory().at(0)?.effectiveOn ?? firstMonday;
  const recordedEnergyIntakes = readRecordedEnergyIntakes(
    stores,
    new Date(Date.parse(`${addDays(firstReadMonday, -28)}T00:00:00Z`) - millisecondsPerDay),
  );
  const missingMealAnswers = readMissingMealAnswers(stores.missingMealQuestion);
  const startedUsingOn = stores.firstSignIn.findStartedOn();
  const weightTrend = computeWeightTrend(dailyWeights);
  const rests = goals.flatMap((goal) => goal.rests);
  const subscriptionStatus = readSubscriptionStatus(stores.subscriptionStatus);

  const usageEvents = mondays.flatMap((reviewedMonday, index): UsageEvent[] => {
    const judgement: ReviewWeekJudgement = isSubscriptionExpired(subscriptionStatus, {
      countedOn: reviewedMonday,
      at: computeNextDayStart(addDays(reviewedMonday, -1), timeZone).startsAt,
    })
      ? { type: "deferred", reason: "subscription_expired" }
      : judgeReviewWeek({
          reviewedMonday,
          startedUsingOn,
          initialExpenditureSource,
          initialExpenditureKcal: initialEstimate?.expenditureKcal,
          dailyWeights,
          recordedEnergyIntakes,
          missingMealAnswers,
          rests,
        });
    const currentGoal = stores.goal.findCurrent();
    if (currentGoal === undefined) {
      throw new Error("目標があるのに、今の目標が無い");
    }
    const maintenance = planPostDeadlineMaintenance({
      goal: currentGoal,
      reviewedMonday,
      weightTrend,
    });
    const postDeadlineMaintenance =
      maintenance === undefined ? undefined : { ...maintenance, goalId: generateRecordId() };
    const reviewedGoalId = postDeadlineMaintenance?.goalId ?? currentGoal.id;
    const previousExpenditureKcal = stores.expenditureEstimate.findCurrent()?.expenditureKcal;
    if (previousExpenditureKcal === undefined) {
      throw new Error("見直す週に当たっていた推定が無い");
    }
    const isLatestWeek = index === mondays.length - 1;
    const { result, askedMissingMeal } = writeRecordChanges(({ addChange }) => {
      const computed: ReviewResult =
        judgement.type === "deferred"
          ? { outcome: { type: "deferred", reason: judgement.reason, goalId: reviewedGoalId } }
          : computeReviewedOutcome(stores, {
              currentGoal,
              reviewedGoalId,
              requiredPaceGoal:
                postDeadlineMaintenance === undefined
                  ? toRequiredPaceGoalFromDay(currentGoal, {
                      firstDay: reviewedMonday,
                      weightTrendKg: judgement.sundayWeightTrendKg,
                    })
                  : {
                      direction: "maintain",
                      targetWeightKg: postDeadlineMaintenance.targetWeightKg,
                      weightTrendKg: judgement.sundayWeightTrendKg,
                    },
              reviewedMonday,
              judgement,
              initialExpenditureSource,
              recordedEnergyIntakes,
              missingMealAnswers,
            });
      writeWeeklyReview(stores, addChange, {
        effectiveOn: reviewedMonday,
        reviewedAt: now,
        timeZone,
        postDeadlineMaintenance,
        outcome: computed.outcome,
      });
      return {
        result: computed,
        askedMissingMeal:
          isLatestWeek &&
          !(judgement.type === "deferred" && unaskedDeferralReasons.includes(judgement.reason)) &&
          askMissingMeal(stores, addChange, {
            reviewedMonday,
            startedUsingOn,
          }),
      };
    });
    const expenditureKcal =
      result.outcome.type === "reviewed"
        ? result.outcome.expenditure.expenditureKcal
        : previousExpenditureKcal;
    const reviewNumber = previousReviewCount + index + 1;
    const movedToMaintenance: UsageEvent[] =
      postDeadlineMaintenance === undefined || currentGoal.weightChange === undefined
        ? []
        : [
            {
              name: "goal_moved_to_maintenance",
              daysAfterDeadline: countDaysBetween(
                currentGoal.weightChange.deadlineOn,
                reviewedMonday,
              ),
            },
          ];
    const reported = {
      initialExpenditureSource,
      expenditureChangeFromInitialKcal:
        initialEstimate !== undefined && reviewNumbersComparedWithInitial.includes(reviewNumber)
          ? expenditureKcal - initialEstimate.expenditureKcal
          : undefined,
      reviewedWeekCount: mondays.length,
    };
    const weeklyReview = match(result)
      .with({ outcome: { type: "deferred" } }, ({ outcome: { reason } }): UsageEvent => ({
        name: "weekly_review",
        ...reported,
        outcome: "deferred",
        deferralReason: reason,
      }))
      .with(
        { outcome: { type: "reviewed" } },
        ({ outcome: { dailyGuide }, measures }): UsageEvent => ({
          name: "weekly_review",
          ...reported,
          outcome: "reviewed",
          limitHits: dailyGuide.limitHits,
          mainReason: dailyGuide.mainReason,
          expenditureChangeKcal: expenditureKcal - previousExpenditureKcal,
          ...measures,
        }),
      )
      .exhaustive();
    return [
      weeklyReview,
      ...movedToMaintenance,
      ...(askedMissingMeal ? [{ name: "missing_meal_question_asked" as const }] : []),
    ];
  });
  return { reviewedWeekCount: mondays.length, usageEvents };
};

type ReviewResult =
  | { outcome: Extract<WeeklyReviewToWrite["outcome"], { type: "deferred" }> }
  | {
      outcome: Extract<WeeklyReviewToWrite["outcome"], { type: "reviewed" }>;
      measures: {
        deviationKg: number;
        gain: number;
        recordedMealDayCount: number;
        weightChangeDayCount: number;
        hitAdjustmentLimit: boolean;
      };
    };

const unaskedDeferralReasons: readonly WeeklyReviewDeferralReason[] = [
  "subscription_expired",
  "goal_rest",
];

const reviewNumbersComparedWithInitial: readonly number[] = [4, 8];

const computeReviewedOutcome = (
  stores: WeeklyReviewStores,
  {
    currentGoal,
    reviewedGoalId,
    requiredPaceGoal,
    reviewedMonday,
    judgement,
    initialExpenditureSource,
    recordedEnergyIntakes,
    missingMealAnswers,
  }: {
    currentGoal: Goal;
    reviewedGoalId: RecordId;
    requiredPaceGoal: RequiredPaceGoal;
    reviewedMonday: string;
    judgement: Extract<ReviewWeekJudgement, { type: "reviewable" }>;
    initialExpenditureSource: InitialExpenditureSource | undefined;
    recordedEnergyIntakes: readonly RecordedEnergyIntake[];
    missingMealAnswers: MissingMealAnswerOfSlots;
  },
): Extract<ReviewResult, { measures: unknown }> => {
  const previousEstimate = stores.expenditureEstimate.findCurrent();
  const previousDailyGuide = stores.dailyGuide.findLatestOfGoalBefore(
    currentGoal.id,
    reviewedMonday,
  );
  const previousDailyGuideEstimate =
    previousDailyGuide === undefined
      ? undefined
      : stores.expenditureEstimate.find(previousDailyGuide.expenditureEstimateId);
  if (
    previousEstimate === undefined ||
    previousDailyGuide === undefined ||
    previousDailyGuideEstimate === undefined
  ) {
    throw new Error("見直す週に当たっていた推定か1日の目安が無い");
  }
  const expenditure = computeReviewedExpenditure({
    previousExpenditureKcal: previousEstimate.expenditureKcal,
    averageEnergyIntakeKcal: judgement.averageEnergyIntakeKcal,
    recordedMealDayCount: judgement.recordedMealDayCount,
    actualWeightChangeKg: judgement.actualWeightChangeKg,
    weightChangeDayCount: judgement.weightChangeDayCount,
    initialExpenditureSource,
    previousWeeks: stores.weeklyReview.findReviewHistory().map(({ effectiveOn, type }) =>
      match(type)
        .with("deferred", () => ({ type: "deferred" as const }))
        .with("reviewed", () => ({
          type: "reviewed" as const,
          recordedMealDayCount: countReviewedWeekMealDays(
            effectiveOn,
            recordedEnergyIntakes,
            missingMealAnswers,
          ),
        }))
        .exhaustive(),
    ),
  });
  const dailyGuide = computeReviewedDailyGuide({
    expenditureKcal: expenditure.expenditureKcal,
    previous: {
      energyKcal: previousDailyGuide.energyKcal,
      expenditureKcal: previousDailyGuideEstimate.expenditureKcal,
    },
    goal: requiredPaceGoal,
  });
  return {
    outcome: {
      type: "reviewed",
      expenditure: {
        expenditureKcal: expenditure.expenditureKcal,
        deviationDirection: expenditure.deviationDirection,
      },
      dailyGuide: { ...dailyGuide, goalId: reviewedGoalId },
    },
    measures: {
      deviationKg: roundToThousandths(expenditure.deviationKg),
      gain: roundToThousandths(expenditure.gain),
      recordedMealDayCount: judgement.recordedMealDayCount,
      weightChangeDayCount: judgement.weightChangeDayCount,
      hitAdjustmentLimit: expenditure.hitAdjustmentLimit,
    },
  };
};

const roundToThousandths = (value: number): number => Math.round(value * 1000) / 1000;
