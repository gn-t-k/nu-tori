import { R } from "@praha/byethrow";
import { acceptedDeadlineDays } from "./accepted-deadline";
import { computeGoalProposals } from "./compute-goal-proposals";
import type { GoalDirection } from "./goal-direction";
import type { GoalSetupRequestRejectedError } from "./goal-setup-request-rejected-error";
import type { GoalSetupSituation } from "./goal-setup-situation";
import type { GoalSetupStores } from "./goal-setup-stores";
import { resolveGoalSetupBasis, type GoalSetupBasis } from "./goal-setup-basis";

export type GoalSetupPreview = {
  canBackCalculate: boolean | undefined;
  canOfferLoseProposals: boolean | undefined;
};

export const previewGoalSetup = (
  stores: GoalSetupStores,
  request: GoalSetupSituation & { direction: GoalDirection },
  now: Date,
): R.Result<GoalSetupPreview, GoalSetupRequestRejectedError> =>
  R.pipe(
    resolveGoalSetupBasis(stores, request, now),
    R.map((basis) => ({
      canBackCalculate:
        basis.currentGoal === undefined
          ? basis.expenditure?.source === "back_calculated"
          : undefined,
      canOfferLoseProposals:
        request.direction === "lose" ? canOfferLoseProposals(basis) : undefined,
    })),
  );

const canOfferLoseProposals = ({
  startingWeightTrend,
  expenditure,
}: GoalSetupBasis): boolean | undefined =>
  startingWeightTrend === undefined || expenditure === undefined
    ? undefined
    : computeGoalProposals({
        direction: "lose",
        expenditureKcal: expenditure.kcal,
        startingWeightTrendKg: startingWeightTrend.trendKg,
        daysFromStartToDeadline: acceptedDeadlineDays.minimum,
      }).proposals.some(({ status }) => status === "offered");
