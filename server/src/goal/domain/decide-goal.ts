import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordChangeWrites } from "../../domain/record-change-writes";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { UsageEvent } from "../../domain/usage-event";
import type { CustomTargetWeightRejectionReason } from "./custom-target-weight-rejection-reason";
import type { GoalDirection } from "./goal-direction";
import {
  assessGoalDecision,
  type GoalChoice,
  type GoalDecisionAssessment,
  type GoalProposals,
  type ShownGoal,
} from "./goal-offer";
import { type CompleteGoalSetupBasis, resolveCompleteGoalSetupBasis } from "./goal-setup-basis";
import type { GoalSetupRequestRejectedError } from "./goal-setup-request-rejected-error";
import type { GoalSetupSituation } from "./goal-setup-situation";
import { type GoalDecisionRecord, readGoalDecisionRecords } from "./read-goal-decision-records";
import type { GoalSetupStores } from "./goal-setup-stores";
import { writeGoalDecision } from "./write-goal-decision";

export type GoalDecisionRequest = GoalSetupSituation & {
  requestId: string;
  startedOn: string;
  choice: GoalChoice;
  shown: ShownGoal;
  rejectedCustomTargetWeightCount: number;
};

export type GoalDecision =
  | { status: "decided"; records: GoalDecisionRecord[] }
  | { status: "recalculated"; proposals: GoalProposals }
  | {
      status: "custom_target_weight_rejected";
      startedOn: string;
      reason: CustomTargetWeightRejectionReason;
      nearestAcceptedTargetWeightKg: number | undefined;
    };

export const decideGoal = (
  writeRecordChanges: RecordChangeWriter,
  stores: GoalDecisionStores,
  request: GoalDecisionRequest,
  now: Date,
): GoalDecisionResult =>
  writeRecordChanges(({ addChange }): GoalDecisionResult => {
    const decidedGoal = stores.goal.findByDecisionRequest(request.requestId);
    if (decidedGoal !== undefined) {
      return R.succeed({
        decision: { status: "decided", records: readGoalDecisionRecords(stores, decidedGoal) },
        usageEvents: [],
      });
    }
    return R.pipe(
      R.do(),
      R.bind("basis", () => resolveCompleteGoalSetupBasis(stores, request, now)),
      R.bind("assessment", ({ basis }) => assessGoalDecision(basis, request)),
      R.map(({ basis, assessment }) =>
        match(assessment)
          .returnType<{ decision: GoalDecision; usageEvents: UsageEvent[] }>()
          .with({ status: "recalculated" }, (decision) => ({ decision, usageEvents: [] }))
          .with(
            { status: "custom_target_weight_rejected" },
            ({ status, reason, nearestAcceptedTargetWeightKg }) => ({
              decision: {
                status,
                startedOn: basis.startedOn,
                reason,
                nearestAcceptedTargetWeightKg,
              },
              usageEvents: [],
            }),
          )
          .with({ status: "accepted" }, (accepted) =>
            writeDecidedGoal({ stores, addChange, basis, accepted, request, now }),
          )
          .exhaustive(),
      ),
    );
  });

type GoalDecisionStores = GoalSetupStores & Pick<RecordKindStores, "dailyGuide">;

type GoalDecisionResult = R.Result<
  { decision: GoalDecision; usageEvents: UsageEvent[] },
  GoalSetupRequestRejectedError
>;

const writeDecidedGoal = ({
  stores,
  addChange,
  basis,
  accepted,
  request,
  now,
}: {
  stores: GoalDecisionStores;
  addChange: RecordChangeWrites["addChange"];
  basis: CompleteGoalSetupBasis;
  accepted: Extract<GoalDecisionAssessment, { status: "accepted" }>;
  request: GoalDecisionRequest;
  now: Date;
}): { decision: GoalDecision; usageEvents: UsageEvent[] } => {
  const { initialExpenditure, observedExpenditureSource } = match(basis.expenditure)
    .with({ source: "current" }, () => ({
      initialExpenditure: undefined,
      observedExpenditureSource: "previous" as const,
    }))
    .with({ source: "back_calculated" }, { source: "formula" }, ({ source, kcal }) => ({
      initialExpenditure: { expenditureKcal: kcal, source },
      observedExpenditureSource: source,
    }))
    .exhaustive();
  const goalId = writeGoalDecision(stores, addChange, {
    requestId: request.requestId,
    goal: {
      startedOn: basis.startedOn,
      startingWeightTrendKg: basis.startingWeightTrend.trendKg,
      targetWeightKg: accepted.targetWeightKg,
      decidedAt: now,
      timeZone: request.timeZone,
      weightChange: accepted.weightChange,
    },
    dailyGuide: accepted.dailyGuide,
    initialExpenditure,
  });
  const goal = stores.goal.find(goalId);
  if (goal === undefined) {
    throw new Error("書いた目標が読めない");
  }
  return {
    decision: { status: "decided", records: readGoalDecisionRecords(stores, goal) },
    usageEvents: [
      {
        name: "goal_decision_recorded",
        direction: match(request.choice)
          .returnType<GoalDirection>()
          .with({ type: "maintain" }, () => "maintain")
          .with({ type: "proposal" }, { type: "custom" }, ({ direction }) => direction)
          .exhaustive(),
        isFirstGoal: basis.currentGoal === undefined,
        chosenPlan: accepted.weightChange?.pacePlan ?? "maintain",
        hadSlowedProposal: accepted.hadSlowedProposal,
        rejectedCustomTargetWeightCount: request.rejectedCustomTargetWeightCount,
        expenditureSource: observedExpenditureSource,
        limitHits: accepted.dailyGuide.limitHits,
      },
    ],
  };
};
