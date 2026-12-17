import type { WeightTrend } from "../weight-trend";

export const findWeightTrendOnOrBefore = (
  trend: WeightTrend,
  calendarDay: string,
): WeightTrend[number] | undefined => trend.findLast((entry) => entry.calendarDay <= calendarDay);
