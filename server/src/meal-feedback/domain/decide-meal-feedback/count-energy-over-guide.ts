import {
  type DaySituation,
  judgeAgainstGuide,
  type MainNutrition,
} from "../../../day-situation/domain";
import type { EnergyOverGuide } from "../meal-feedback-request";

export const countEnergyOverGuide = ({
  dayTotal,
  guide,
  recentDaysNewestFirst,
}: Pick<DaySituation, "dayTotal" | "guide" | "recentDaysNewestFirst">):
  | EnergyOverGuide
  | undefined => {
  if (dayTotal === undefined || guide === undefined) {
    return undefined;
  }
  const totals = new Map<number, MainNutrition | undefined>([
    [0, dayTotal],
    ...recentDaysNewestFirst.map(({ daysAgo, total }) => [daysAgo, total] as const),
  ]);
  const isOverByDaysAgo = Array.from({ length: daysToCount }, (_, daysAgo) => {
    const total = totals.get(daysAgo);
    return total !== undefined && judgeAgainstGuide({ eaten: total, guide }).energyKcal === "over";
  });
  const [isOverToday = false, ...isOverBeforeToday] = isOverByDaysAgo;
  return {
    isOverToday,
    dayCount: isOverByDaysAgo.filter(Boolean).length,
    consecutiveDayCount: [...(isOverToday ? isOverByDaysAgo : isOverBeforeToday), false].indexOf(
      false,
    ),
  };
};

const daysToCount = 7;
