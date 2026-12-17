import { type DailyGuide, dailyGuideLimitTypes } from "../../daily-guide/domain/daily-guide";
import type { RecordChangeWrites } from "../../domain/record-change-writes";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import {
  type InitialExpenditureSource,
  initialExpenditureSources,
} from "../../expenditure-estimate/domain/expenditure-estimate";
import { type DecidedGoal, type Goal, pacePlans } from "./goal";
import { isListed } from "../../domain/is-listed";

export const writeGoalDecision = (
  stores: Pick<RecordKindStores, "goal" | "dailyGuide" | "expenditureEstimate">,
  addChange: RecordChangeWrites["addChange"],
  decision: {
    requestId: string;
    goal: Omit<DecidedGoal, "id">;
    dailyGuide: Pick<
      DailyGuide,
      "energyKcal" | "proteinG" | "fatG" | "carbohydrateG" | "limitHits"
    >;
    initialExpenditure: InitialExpenditure | undefined;
  },
): RecordId => {
  const { requestId, goal, dailyGuide, initialExpenditure } = decision;
  const currentGoal = stores.goal.findCurrent();
  const currentEstimateId = stores.expenditureEstimate.findCurrent()?.id;
  requireWritable({ goal, dailyGuide, initialExpenditure, currentGoal, currentEstimateId });

  const goalId = generateRecordId();
  const dailyGuideId = generateRecordId();
  const expenditureEstimateId = currentEstimateId ?? generateRecordId();
  if (initialExpenditure !== undefined) {
    stores.expenditureEstimate.insert({
      id: expenditureEstimateId,
      effectiveOn: goal.startedOn,
      expenditureKcal: initialExpenditure.expenditureKcal,
      estimatedAt: goal.decidedAt,
      initialSource: initialExpenditure.source,
    });
  }
  stores.goal.insert({ ...goal, id: goalId });
  if (currentGoal !== undefined) {
    stores.goal.insertClosure({ goalId: currentGoal.id, nextGoalId: goalId });
  }
  stores.dailyGuide.insert({
    ...dailyGuide,
    id: dailyGuideId,
    goalId,
    expenditureEstimateId,
    effectiveOn: goal.startedOn,
  });
  stores.goal.insertDecisionReceipt({ requestId, goalId });

  if (currentGoal !== undefined) {
    addChange({ recordType: "goal", recordId: currentGoal.id });
  }
  addChange({ recordType: "goal", recordId: goalId });
  addChange({ recordType: "daily_guide", recordId: dailyGuideId });
  if (initialExpenditure !== undefined) {
    addChange({ recordType: "expenditure_estimate", recordId: expenditureEstimateId });
  }
  return goalId;
};

type InitialExpenditure = { expenditureKcal: number; source: InitialExpenditureSource };

const requireWritable = ({
  goal,
  dailyGuide,
  initialExpenditure,
  currentGoal,
  currentEstimateId,
}: {
  goal: Omit<DecidedGoal, "id">;
  dailyGuide: Pick<DailyGuide, "limitHits">;
  initialExpenditure: InitialExpenditure | undefined;
  currentGoal: Goal | undefined;
  currentEstimateId: RecordId | undefined;
}): void => {
  if (initialExpenditure !== undefined && currentEstimateId !== undefined) {
    throw new Error("推定消費カロリーの推定がもうあるのに、推定の始まりを書こうとした");
  }
  if (initialExpenditure === undefined && currentEstimateId === undefined) {
    throw new Error("推定消費カロリーの推定が無いのに、推定の始まりを渡していない");
  }
  if (currentGoal !== undefined && goal.startedOn < currentGoal.startedOn) {
    throw new Error("新しい目標の開始の日が、今の目標の開始の日より前");
  }
  if (goal.weightChange !== undefined && goal.targetWeightKg === goal.startingWeightTrendKg) {
    throw new Error("減量・増量の目標の目標体重が、開始の日の体重の傾向と等しい");
  }
  if (goal.weightChange !== undefined && !isListed(pacePlans, goal.weightChange.pacePlan)) {
    throw new Error("速さの案の値が一覧に無い");
  }
  if (
    initialExpenditure !== undefined &&
    !isListed(initialExpenditureSources, initialExpenditure.source)
  ) {
    throw new Error("推定の始まりの出どころの値が一覧に無い");
  }
  if (!dailyGuide.limitHits.every((limitType) => isListed(dailyGuideLimitTypes, limitType))) {
    throw new Error("当たった上限と下限の値が一覧に無い");
  }
};
