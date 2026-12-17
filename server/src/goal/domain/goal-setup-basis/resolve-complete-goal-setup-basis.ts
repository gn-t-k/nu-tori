import { R } from "@praha/byethrow";
import type { GoalSetupExpenditure } from "../goal-setup-expenditure";
import { GoalSetupRequestRejectedError } from "../goal-setup-request-rejected-error";
import type { GoalSetupSituation } from "../goal-setup-situation";
import type { GoalSetupStores } from "../goal-setup-stores";
import {
  resolveGoalSetupBasis,
  type GoalSetupBasis,
  type StartingWeightTrend,
} from "./resolve-goal-setup-basis";

export type CompleteGoalSetupBasis = Pick<GoalSetupBasis, "startedOn" | "currentGoal"> & {
  startingWeightTrend: StartingWeightTrend;
  expenditure: GoalSetupExpenditure;
};

export const resolveCompleteGoalSetupBasis = (
  stores: GoalSetupStores,
  situation: GoalSetupSituation,
  now: Date,
): R.Result<CompleteGoalSetupBasis, GoalSetupRequestRejectedError> =>
  R.pipe(
    resolveGoalSetupBasis(stores, situation, now),
    R.andThen(({ startedOn, currentGoal, startingWeightTrend, expenditure }) => {
      if (startingWeightTrend === undefined) {
        return R.fail(new GoalSetupRequestRejectedError({ reason: "weight_record_missing" }));
      }
      if (expenditure === undefined) {
        return R.fail(new GoalSetupRequestRejectedError({ reason: "body_data_missing" }));
      }
      return R.succeed({ startedOn, currentGoal, startingWeightTrend, expenditure });
    }),
  );
