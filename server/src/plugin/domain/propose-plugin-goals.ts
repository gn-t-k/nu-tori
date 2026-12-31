import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import type { BodyData } from "../../expenditure-estimate/domain/body-data";
import {
  assessCustomTargetWeight,
  type CustomTargetWeightAssessment,
} from "../../goal/domain/assess-custom-target-weight";
import type { GoalProposals } from "../../goal/domain/goal-offer";
import type { GoalSetupRequestRejectedError } from "../../goal/domain/goal-setup-request-rejected-error";
import type { GoalSetupStores } from "../../goal/domain/goal-setup-stores";
import { proposeGoals } from "../../goal/domain/propose-goals";
import type { WeightChangeDirection } from "../../goal/domain/weight-change-direction";

export type PluginGoalProposalsRequest = {
  plan:
    | { direction: "maintain" }
    | {
        direction: WeightChangeDirection;
        deadlineOn: string;
        customTargetWeightKg: number | undefined;
      };
  bodyData: BodyData | undefined;
};

export type PluginGoalProposals = {
  proposals: GoalProposals;
  customTargetWeight: CustomTargetWeightAssessment["evaluation"] | undefined;
};

export const proposePluginGoals = (
  stores: GoalSetupStores,
  { plan, bodyData }: PluginGoalProposalsRequest,
  { now, timeZone }: { now: Date; timeZone: string },
): R.Result<PluginGoalProposals, GoalSetupRequestRejectedError> => {
  const situation = { timeZone, bodyData, preUseEnergyIntakes: [] };
  return R.pipe(
    R.do(),
    R.bind("proposals", () => proposeGoals(stores, { ...situation, plan }, now)),
    R.bind("customTargetWeight", () =>
      match(plan)
        .returnType<
          R.Result<PluginGoalProposals["customTargetWeight"], GoalSetupRequestRejectedError>
        >()
        .with({ direction: "maintain" }, () => R.succeed(undefined))
        .with(
          { direction: "lose" },
          { direction: "gain" },
          ({ direction, deadlineOn, customTargetWeightKg }) =>
            customTargetWeightKg === undefined
              ? R.succeed(undefined)
              : R.pipe(
                  assessCustomTargetWeight(
                    stores,
                    { ...situation, direction, deadlineOn, targetWeightKg: customTargetWeightKg },
                    now,
                  ),
                  R.map(({ evaluation }) => evaluation),
                ),
        )
        .exhaustive(),
    ),
  );
};
