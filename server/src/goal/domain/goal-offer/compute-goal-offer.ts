import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import type { CompleteGoalSetupBasis } from "../goal-setup-basis";
import type { GoalSetupRequestRejectedError } from "../goal-setup-request-rejected-error";
import type { WeightChangeDirection } from "../weight-change-direction";
import { type MaintenanceOffer, offerMaintenance } from "./offer-maintenance";
import { offerWeightChange, type WeightChangeOffer } from "./offer-weight-change";

export type GoalProposalsPlan =
  | { direction: "maintain" }
  | { direction: WeightChangeDirection; deadlineOn: string };

export type GoalOffer = Pick<
  CompleteGoalSetupBasis,
  "startedOn" | "startingWeightTrend" | "expenditure"
> & { plan: MaintenanceOffer | WeightChangeOffer };

export const computeGoalOffer = (
  basis: CompleteGoalSetupBasis,
  plan: GoalProposalsPlan,
): R.Result<GoalOffer, GoalSetupRequestRejectedError> => {
  const { startedOn, startingWeightTrend, expenditure } = basis;
  return R.pipe(
    match(plan)
      .returnType<R.Result<GoalOffer["plan"], GoalSetupRequestRejectedError>>()
      .with({ direction: "maintain" }, () => R.succeed(offerMaintenance(basis)))
      .with({ direction: "lose" }, { direction: "gain" }, (weightChangePlan) =>
        offerWeightChange(basis, weightChangePlan),
      )
      .exhaustive(),
    R.map((offered) => ({ startedOn, startingWeightTrend, expenditure, plan: offered })),
  );
};
