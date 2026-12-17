import { computeMaintenancePlan } from "../compute-maintenance-plan";
import type { CompleteGoalSetupBasis } from "../goal-setup-basis";

export type MaintenanceOffer = {
  direction: "maintain";
  maintenance: ReturnType<typeof computeMaintenancePlan>;
};

export const offerMaintenance = ({
  startingWeightTrend,
  expenditure,
}: CompleteGoalSetupBasis): MaintenanceOffer => ({
  direction: "maintain",
  maintenance: computeMaintenancePlan({
    expenditureKcal: expenditure.kcal,
    startingWeightTrendKg: startingWeightTrend.trendKg,
  }),
});
