import { type DaySituation, judgeAgainstGuide } from "../../../day-situation/domain";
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
  const days = [{ daysAgo: 0, total: dayTotal, guide }, ...recentDaysNewestFirst];
  const isOverByDaysAgo = Array.from({ length: daysToCount }, (_, daysAgo) => {
    const day = days.find((candidate) => candidate.daysAgo === daysAgo);
    return (
      day?.total !== undefined &&
      day.guide !== undefined &&
      judgeAgainstGuide({ eaten: day.total, guide: day.guide }).energyKcal === "over"
    );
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
