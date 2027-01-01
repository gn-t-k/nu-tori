import dailyGuideBandJson from "../../../../../shared/daily-guide-band.json";
import { minimumDailyGuideEnergyKcal } from "../../../daily-guide/domain/minimum-daily-guide-energy-kcal";
import type { MainNutrition } from "../main-nutrition";

export type GuideStanding = "below" | "met" | "over";
export type GuideStandings = Readonly<Record<keyof MainNutrition, GuideStanding>>;

export const judgeAgainstGuide = ({
  eaten,
  guide,
}: {
  eaten: MainNutrition;
  guide: MainNutrition;
}): GuideStandings => {
  const energyKcal = judgeEnergy(eaten.energyKcal, guide.energyKcal);
  const judgeWithEnergy = (key: "fat" | "carbohydrate"): GuideStanding => {
    if (eaten[key] < guide[key]) {
      return "below";
    }
    return energyKcal === "over" && eaten[key] > guide[key] ? "over" : "met";
  };
  return {
    energyKcal,
    protein: eaten.protein < guide.protein ? "below" : "met",
    fat: judgeWithEnergy("fat"),
    carbohydrate: judgeWithEnergy("carbohydrate"),
  };
};

const judgeEnergy = (eatenKcal: number, guideKcal: number): GuideStanding => {
  if (eatenKcal * 100 > guideKcal * (100 + bandPercent)) {
    return "over";
  }
  const isUnderBand =
    eatenKcal * 100 < guideKcal * (100 - bandPercent) || eatenKcal < minimumDailyGuideEnergyKcal;
  return eatenKcal < guideKcal && isUnderBand ? "below" : "met";
};

const { bandPercent } = dailyGuideBandJson;
