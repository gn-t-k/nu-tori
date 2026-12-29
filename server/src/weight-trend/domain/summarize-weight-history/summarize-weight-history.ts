import type { CalendarDayRange } from "../../../domain/calendar-day-range";
import { type CalendarUnit, splitCalendarDayRange } from "../../../domain/split-calendar-day-range";
import { computeWeightTrend } from "../compute-weight-trend";
import type { readDailyWeights } from "../read-daily-weights";
import type { WeightTrend } from "../weight-trend";

export type WeightHistoryQuery = { days: CalendarDayRange; by: CalendarUnit };

type DailyWeight = ReturnType<typeof readDailyWeights>[number];

export type WeightHistory = {
  measuredDayCount: number;
  change: { from: WeightTrend[number]; to: WeightTrend[number] } | undefined;
  lightest: DailyWeight | undefined;
  heaviest: DailyWeight | undefined;
  groups: readonly {
    span: CalendarDayRange;
    measuredDayCount: number;
    lastTrendKg: number | undefined;
  }[];
};

export const summarizeWeightHistory = (
  dailyWeights: readonly DailyWeight[],
  { days, by }: WeightHistoryQuery,
): WeightHistory => {
  const measured = dailyWeights.filter(isIn(days));
  const trend = computeWeightTrend(dailyWeights).filter(isIn(days));
  const from = trend.at(0);
  const to = trend.at(-1);
  return {
    measuredDayCount: measured.length,
    change: from === undefined || to === undefined ? undefined : { from, to },
    lightest: findExtreme(measured, (weight, found) => weight < found),
    heaviest: findExtreme(measured, (weight, found) => weight > found),
    groups: splitCalendarDayRange(days, by).map((span) => ({
      span,
      measuredDayCount: measured.filter(isIn(span)).length,
      lastTrendKg: trend.findLast(isIn(span))?.trendKg,
    })),
  };
};

const isIn =
  ({ firstDay, lastDay }: CalendarDayRange) =>
  ({ calendarDay }: { calendarDay: string }): boolean =>
    firstDay <= calendarDay && calendarDay <= lastDay;

const findExtreme = (
  weights: readonly DailyWeight[],
  isBeyond: (weightKg: number, foundKg: number) => boolean,
): DailyWeight | undefined =>
  weights.reduce<DailyWeight | undefined>(
    (found, weight) =>
      found === undefined || isBeyond(weight.weightKg, found.weightKg) ? weight : found,
    undefined,
  );
