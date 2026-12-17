import type { ComputedReviewedDailyGuide } from "../../daily-guide/domain/computed-daily-guide";
import {
  type DailyGuide,
  dailyGuideLimitTypes,
  dailyGuideMainReasons,
} from "../../daily-guide/domain/daily-guide";
import { computeDayOfWeek } from "../../domain/compute-day-of-week";
import type { RecordChangeWrites } from "../../domain/record-change-writes";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import {
  type ExpenditureDeviationDirection,
  expenditureDeviationDirections,
} from "../../expenditure-estimate/domain/expenditure-estimate";
import {
  type WeeklyReview,
  type WeeklyReviewDeferral,
  weeklyReviewDeferralReasons,
} from "./weekly-review";
import { isListed } from "../../domain/is-listed";

export type WeeklyReviewToWrite = Omit<WeeklyReview, "id" | "outcome"> & {
  postDeadlineMaintenance: PostDeadlineMaintenanceToWrite | undefined;
  outcome:
    | WeeklyReviewDeferral
    | {
        type: "reviewed";
        expenditure: {
          expenditureKcal: number;
          deviationDirection: ExpenditureDeviationDirection;
        };
        dailyGuide: ComputedReviewedDailyGuide & { goalId: RecordId };
      };
};

export type PostDeadlineMaintenanceToWrite = {
  goalId: RecordId;
  targetWeightKg: number;
  startingWeightTrendKg: number;
};

export const writeWeeklyReview = (
  stores: Pick<RecordKindStores, "weeklyReview" | "goal" | "expenditureEstimate" | "dailyGuide">,
  addChange: RecordChangeWrites["addChange"],
  review: WeeklyReviewToWrite,
): RecordId => {
  const { outcome, ...weeklyReview } = review;
  requireWritable(stores, review);

  const { postDeadlineMaintenance } = review;
  const previousGoal = stores.goal.findCurrent();
  const maintenanceMove =
    postDeadlineMaintenance === undefined || previousGoal === undefined
      ? { writeRows: () => {}, changes: [] }
      : {
          writeRows: () =>
            writePostDeadlineMaintenance(stores, review, postDeadlineMaintenance, previousGoal.id),
          changes: [
            { recordType: "goal" as const, recordId: previousGoal.id },
            { recordType: "goal" as const, recordId: postDeadlineMaintenance.goalId },
          ],
        };
  const copiedDailyGuide =
    postDeadlineMaintenance !== undefined && outcome.type === "deferred"
      ? findCopiedDailyGuide(stores, {
          effectiveOn: review.effectiveOn,
          goalId: postDeadlineMaintenance.goalId,
        })
      : undefined;

  const id = generateRecordId();
  stores.weeklyReview.insert({ ...weeklyReview, id });
  if (outcome.type === "deferred") {
    maintenanceMove.writeRows();
    if (copiedDailyGuide !== undefined) {
      stores.dailyGuide.insert(copiedDailyGuide);
    }
    stores.weeklyReview.insertDeferral({
      weeklyReviewId: id,
      reason: outcome.reason,
      goalId: outcome.goalId,
    });
    maintenanceMove.changes.forEach(addChange);
    if (copiedDailyGuide !== undefined) {
      addChange({ recordType: "daily_guide", recordId: copiedDailyGuide.id });
    }
    addChange({ recordType: "weekly_review", recordId: id });
    return id;
  }

  const expenditureEstimateId = generateRecordId();
  const dailyGuideId = generateRecordId();
  const { mainReason, ...dailyGuide } = outcome.dailyGuide;
  stores.expenditureEstimate.insert({
    id: expenditureEstimateId,
    effectiveOn: review.effectiveOn,
    expenditureKcal: outcome.expenditure.expenditureKcal,
    estimatedAt: review.reviewedAt,
    initialSource: undefined,
  });
  stores.weeklyReview.insertReviewedExpenditureEstimate({
    expenditureEstimateId,
    weeklyReviewId: id,
    deviationDirection: outcome.expenditure.deviationDirection,
  });
  maintenanceMove.writeRows();
  stores.dailyGuide.insert({
    ...dailyGuide,
    id: dailyGuideId,
    expenditureEstimateId,
    effectiveOn: review.effectiveOn,
  });
  stores.weeklyReview.insertReviewedDailyGuide({ dailyGuideId, mainReason });

  addChange({ recordType: "expenditure_estimate", recordId: expenditureEstimateId });
  maintenanceMove.changes.forEach(addChange);
  addChange({ recordType: "daily_guide", recordId: dailyGuideId });
  addChange({ recordType: "weekly_review", recordId: id });
  return id;
};

const writePostDeadlineMaintenance = (
  stores: Pick<RecordKindStores, "goal">,
  { effectiveOn, reviewedAt, timeZone }: WeeklyReviewToWrite,
  { goalId, targetWeightKg, startingWeightTrendKg }: PostDeadlineMaintenanceToWrite,
  previousGoalId: RecordId,
): void => {
  stores.goal.insert({
    id: goalId,
    startedOn: effectiveOn,
    startingWeightTrendKg,
    targetWeightKg,
    decidedAt: reviewedAt,
    timeZone,
    weightChange: undefined,
  });
  stores.goal.insertClosure({ goalId: previousGoalId, nextGoalId: goalId });
  stores.goal.insertPostDeadlineMaintenance(goalId);
};

const findCopiedDailyGuide = (
  stores: Pick<RecordKindStores, "goal" | "dailyGuide" | "expenditureEstimate">,
  { effectiveOn, goalId }: { effectiveOn: string; goalId: RecordId },
): DailyGuide => {
  const previousGoal = stores.goal.findCurrent();
  const lastDailyGuide =
    previousGoal === undefined
      ? undefined
      : stores.dailyGuide.findLatestOfGoalBefore(previousGoal.id, effectiveOn);
  const currentEstimate = stores.expenditureEstimate.findCurrent();
  if (lastDailyGuide === undefined || currentEstimate === undefined) {
    throw new Error("期限後の維持に移る前の目標に、1日の目安か推定が無い");
  }
  return {
    ...lastDailyGuide,
    id: generateRecordId(),
    goalId,
    expenditureEstimateId: currentEstimate.id,
    effectiveOn,
    limitHits: [],
  };
};

const requireWritable = (
  stores: Pick<RecordKindStores, "goal" | "expenditureEstimate">,
  { effectiveOn, outcome, postDeadlineMaintenance }: WeeklyReviewToWrite,
): void => {
  if (computeDayOfWeek(effectiveOn) !== "monday") {
    throw new Error("見直しの当てる日が月曜でない");
  }
  const latestEstimate = stores.expenditureEstimate.findCurrent();
  if (latestEstimate !== undefined && effectiveOn <= latestEstimate.effectiveOn) {
    throw new Error("見直す月曜が、最も遅い推定の当てる始まりの日より後でない");
  }
  const goalId = outcome.type === "deferred" ? outcome.goalId : outcome.dailyGuide.goalId;
  const currentGoal = stores.goal.findCurrent();
  if (postDeadlineMaintenance === undefined) {
    if (goalId !== currentGoal?.id) {
      throw new Error("見直しの目標が、今の目標ではない");
    }
  } else {
    if (goalId !== postDeadlineMaintenance.goalId) {
      throw new Error("期限後の維持に移る週の見直しの目標が、作る維持の目標ではない");
    }
    if (
      currentGoal?.weightChange === undefined ||
      effectiveOn <= currentGoal.weightChange.deadlineOn
    ) {
      throw new Error("期限後の維持に移るのが、今の減量・増量の目標の期限の日より後の月曜ではない");
    }
  }
  if (outcome.type === "deferred") {
    if (!isListed(weeklyReviewDeferralReasons, outcome.reason)) {
      throw new Error("見送りの理由の値が一覧に無い");
    }
    return;
  }
  if (!isListed(expenditureDeviationDirections, outcome.expenditure.deviationDirection)) {
    throw new Error("ずれの向きの値が一覧に無い");
  }
  if (!isListed(dailyGuideMainReasons, outcome.dailyGuide.mainReason)) {
    throw new Error("主な理由の値が一覧に無い");
  }
  if (
    !outcome.dailyGuide.limitHits.every((limitType) => isListed(dailyGuideLimitTypes, limitType))
  ) {
    throw new Error("当たった上限と下限の値が一覧に無い");
  }
};
