import { R } from "@praha/byethrow";
import { computeAcceptedTargetWeightRange } from "../compute-accepted-target-weight-range";
import { computeGoalProposals, type GoalProposal } from "../compute-goal-proposals";
import { evaluateCustomTargetWeight } from "../evaluate-custom-target-weight";
import { type CompleteGoalSetupBasis, computeWeightChangeGoalInputs } from "../goal-setup-basis";
import type { GoalSetupRequestRejectedError } from "../goal-setup-request-rejected-error";
import type { WeightChangeDirection } from "../weight-change-direction";

export type WeightChangeOffer = {
  direction: WeightChangeDirection;
  deadlineOn: string;
  proposals: GoalProposal[];
  acceptedTargetWeightRange: ReturnType<typeof computeAcceptedTargetWeightRange>;
  hadSlowedProposal: boolean;
  evaluateCustomTargetWeight: (
    targetWeightKg: number,
  ) => ReturnType<typeof evaluateCustomTargetWeight>;
};

export const offerWeightChange = (
  basis: CompleteGoalSetupBasis,
  plan: { direction: WeightChangeDirection; deadlineOn: string },
): R.Result<WeightChangeOffer, GoalSetupRequestRejectedError> =>
  R.pipe(
    computeWeightChangeGoalInputs(basis, plan),
    R.map((goal) => {
      const { proposals, hadSlowedProposal } = computeGoalProposals(goal);
      return {
        direction: plan.direction,
        deadlineOn: plan.deadlineOn,
        proposals,
        acceptedTargetWeightRange: computeAcceptedTargetWeightRange(goal),
        hadSlowedProposal,
        evaluateCustomTargetWeight: (targetWeightKg: number) =>
          evaluateCustomTargetWeight({ ...goal, targetWeightKg }),
      };
    }),
  );
