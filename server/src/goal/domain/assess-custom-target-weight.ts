import { R } from "@praha/byethrow";
import type { evaluateCustomTargetWeight } from "./evaluate-custom-target-weight";
import { offerWeightChange } from "./goal-offer";
import { resolveCompleteGoalSetupBasis } from "./goal-setup-basis";
import type { GoalSetupRequestRejectedError } from "./goal-setup-request-rejected-error";
import type { GoalSetupSituation } from "./goal-setup-situation";
import type { GoalSetupStores } from "./goal-setup-stores";
import type { WeightChangeDirection } from "./weight-change-direction";

export type CustomTargetWeightAssessment = {
  startedOn: string;
  evaluation: ReturnType<typeof evaluateCustomTargetWeight>;
};

export const assessCustomTargetWeight = (
  stores: GoalSetupStores,
  request: GoalSetupSituation & {
    direction: WeightChangeDirection;
    deadlineOn: string;
    targetWeightKg: number;
  },
  now: Date,
): R.Result<CustomTargetWeightAssessment, GoalSetupRequestRejectedError> =>
  R.pipe(
    resolveCompleteGoalSetupBasis(stores, request, now),
    R.andThen((basis) =>
      R.pipe(
        offerWeightChange(basis, request),
        R.map((offer) => ({
          startedOn: basis.startedOn,
          evaluation: offer.evaluateCustomTargetWeight(request.targetWeightKg),
        })),
      ),
    ),
  );
