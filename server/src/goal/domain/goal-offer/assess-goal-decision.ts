import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import type { ComputedDailyGuide } from "../../../daily-guide/domain/computed-daily-guide";
import type { DailyGuideAmounts } from "../../../daily-guide/domain/daily-guide-amounts";
import { moveDeadlineIntoAcceptedRange } from "../accepted-deadline";
import type { CustomTargetWeightRejectionReason } from "../custom-target-weight-rejection-reason";
import type { GoalWeightChange } from "../goal";
import type { CompleteGoalSetupBasis } from "../goal-setup-basis";
import type { GoalSetupRequestRejectedError } from "../goal-setup-request-rejected-error";
import type { ProposalPace } from "../proposal-pace";
import { roundToTenthKg } from "../round-to-tenth-kg";
import type { WeightChangeDirection } from "../weight-change-direction";
import type { GoalProposalsPlan } from "./compute-goal-offer";
import { offerMaintenance } from "./offer-maintenance";
import { offerWeightChange } from "./offer-weight-change";
import { type GoalProposals, proposeGoalsOnBasis } from "./propose-goals-on-basis";

export type GoalChoice =
  | { type: "maintain" }
  | { type: "proposal"; direction: WeightChangeDirection; deadlineOn: string; pace: ProposalPace }
  | {
      type: "custom";
      direction: WeightChangeDirection;
      deadlineOn: string;
      targetWeightKg: number;
    };

export type ShownGoal = {
  targetWeightKg: number;
  dailyGuide: DailyGuideAmounts;
};

export type GoalDecisionAssessment =
  | {
      status: "accepted";
      targetWeightKg: number;
      dailyGuide: ComputedDailyGuide;
      weightChange: GoalWeightChange | undefined;
      hadSlowedProposal: boolean;
    }
  | { status: "recalculated"; proposals: GoalProposals }
  | {
      status: "custom_target_weight_rejected";
      reason: CustomTargetWeightRejectionReason;
      nearestAcceptedTargetWeightKg: number | undefined;
    };

export const assessGoalDecision = (
  basis: CompleteGoalSetupBasis,
  request: { startedOn: string; choice: GoalChoice; shown: ShownGoal },
): R.Result<GoalDecisionAssessment, GoalSetupRequestRejectedError> => {
  const { choice, shown } = request;
  if (basis.startedOn !== request.startedOn) {
    return recalculate(basis, choice);
  }
  return R.pipe(
    findChosen(basis, choice),
    R.andThen((chosen) =>
      match(chosen)
        .returnType<R.Result<GoalDecisionAssessment, GoalSetupRequestRejectedError>>()
        .with({ status: "unavailable" }, () => recalculate(basis, choice))
        .with({ status: "custom_target_weight_rejected" }, (rejected) => R.succeed(rejected))
        .with({ status: "accepted" }, (accepted) =>
          isSameAsShown(accepted, shown) ? R.succeed(accepted) : recalculate(basis, choice),
        )
        .exhaustive(),
    ),
  );
};

type ChosenGoal =
  | Extract<GoalDecisionAssessment, { status: "accepted" | "custom_target_weight_rejected" }>
  | { status: "unavailable" };

const findChosen = (
  basis: CompleteGoalSetupBasis,
  choice: GoalChoice,
): R.Result<ChosenGoal, GoalSetupRequestRejectedError> =>
  match(choice)
    .returnType<R.Result<ChosenGoal, GoalSetupRequestRejectedError>>()
    .with({ type: "maintain" }, () =>
      R.succeed({
        status: "accepted",
        ...offerMaintenance(basis).maintenance,
        weightChange: undefined,
        hadSlowedProposal: false,
      }),
    )
    .with({ type: "proposal" }, ({ direction, deadlineOn, pace }) =>
      R.pipe(
        offerWeightChange(basis, { direction, deadlineOn }),
        R.map(({ proposals, hadSlowedProposal }): ChosenGoal => {
          const proposal = proposals.find((candidate) => candidate.pace === pace);
          if (proposal === undefined) {
            return { status: "unavailable" };
          }
          return match(proposal)
            .returnType<ChosenGoal>()
            .with({ status: "offered" }, ({ targetWeightKg, dailyGuide }) => ({
              status: "accepted",
              targetWeightKg,
              dailyGuide,
              weightChange: { deadlineOn, pacePlan: pace },
              hadSlowedProposal,
            }))
            .with({ status: "unavailable" }, () => ({ status: "unavailable" }))
            .exhaustive();
        }),
      ),
    )
    .with({ type: "custom" }, ({ direction, deadlineOn, targetWeightKg }) =>
      R.pipe(
        offerWeightChange(basis, { direction, deadlineOn }),
        R.map(({ evaluateCustomTargetWeight, hadSlowedProposal }): ChosenGoal => {
          return match(evaluateCustomTargetWeight(targetWeightKg))
            .returnType<ChosenGoal>()
            .with({ status: "accepted" }, (evaluation) => ({
              status: "accepted",
              targetWeightKg: evaluation.targetWeightKg,
              dailyGuide: evaluation.dailyGuide,
              weightChange: { deadlineOn, pacePlan: "custom" },
              hadSlowedProposal,
            }))
            .with({ status: "rejected" }, ({ reason, nearestAcceptedTargetWeightKg }) => ({
              status: "custom_target_weight_rejected",
              reason,
              nearestAcceptedTargetWeightKg,
            }))
            .exhaustive();
        }),
      ),
    )
    .exhaustive();

const recalculate = (
  basis: CompleteGoalSetupBasis,
  choice: GoalChoice,
): R.Result<GoalDecisionAssessment, GoalSetupRequestRejectedError> => {
  const plan = match(choice)
    .returnType<GoalProposalsPlan>()
    .with({ type: "maintain" }, () => ({ direction: "maintain" }))
    .with({ type: "proposal" }, { type: "custom" }, ({ direction, deadlineOn }) => ({
      direction,
      deadlineOn: moveDeadlineIntoAcceptedRange({ startedOn: basis.startedOn, deadlineOn }),
    }))
    .exhaustive();
  return R.pipe(
    proposeGoalsOnBasis(basis, plan),
    R.map((proposals) => ({ status: "recalculated", proposals })),
  );
};

const isSameAsShown = (
  accepted: Pick<
    Extract<GoalDecisionAssessment, { status: "accepted" }>,
    "targetWeightKg" | "dailyGuide"
  >,
  shown: ShownGoal,
): boolean =>
  accepted.targetWeightKg === roundToTenthKg(shown.targetWeightKg, "round") &&
  accepted.dailyGuide.energyKcal === shown.dailyGuide.energyKcal &&
  accepted.dailyGuide.proteinG === shown.dailyGuide.proteinG &&
  accepted.dailyGuide.fatG === shown.dailyGuide.fatG &&
  accepted.dailyGuide.carbohydrateG === shown.dailyGuide.carbohydrateG;
