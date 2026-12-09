import { computeDailyGuideEnergy } from "../compute-daily-guide-energy";
import { computeMacronutrientGuides } from "../compute-macronutrient-guides";
import type { ComputedDailyGuide } from "../computed-daily-guide";
import type { DailyGuideGoal } from "../daily-guide-goal";

export const computeDailyGuide = ({
  expenditureKcal,
  goal,
}: {
  expenditureKcal: number;
  goal: DailyGuideGoal;
}): ComputedDailyGuide => {
  const { energyKcal, limitHits } = computeDailyGuideEnergy({ expenditureKcal, goal });
  return {
    energyKcal,
    ...computeMacronutrientGuides({ energyKcal, targetWeightKg: goal.targetWeightKg }),
    limitHits,
  };
};
