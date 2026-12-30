import type { CalendarDayRange } from "../../../domain/calendar-day-range";
import { computeDayOfWeek } from "../../../domain/compute-day-of-week";
import { type CalendarUnit, splitCalendarDayRange } from "../../../domain/split-calendar-day-range";

export type IntakeSummaryQuery = {
  days: CalendarDayRange;
  by: CalendarUnit | "weekday_or_weekend";
};

export type IntakeSummary = {
  whole: IntakeAverage;
  groups: readonly (IntakeAverage & {
    span: CalendarDayRange | "weekday" | "weekend";
  })[];
};

type IntakeAverage = {
  recordedDayCount: number;
  averagedDayCount: number;
  average: IntakeAmounts | undefined;
  differenceFromGuide: IntakeAmounts | undefined;
};

export type IntakeAmounts = Record<"energyKcal" | "proteinG" | "fatG" | "carbohydrateG", number>;

export type DayIntake = {
  calendarDay: string;
  intake: IntakeAmounts;
  guide: IntakeAmounts | undefined;
};

export const averageIntakes = (
  recordedDays: readonly string[],
  intakes: readonly DayIntake[],
  { days, by }: IntakeSummaryQuery,
): IntakeSummary => {
  const averageOver = (includes: (calendarDay: string) => boolean): IntakeAverage =>
    averageDays(
      recordedDays.filter(includes).length,
      intakes.filter(({ calendarDay }) => includes(calendarDay)),
    );
  return {
    whole: averageOver(() => true),
    groups:
      by === "weekday_or_weekend"
        ? [
            { span: "weekday", ...averageOver((calendarDay) => !isWeekend(calendarDay)) },
            { span: "weekend", ...averageOver(isWeekend) },
          ]
        : splitCalendarDayRange(days, by).map((span) => ({
            span,
            ...averageOver(
              (calendarDay) => span.firstDay <= calendarDay && calendarDay <= span.lastDay,
            ),
          })),
  };
};

const isWeekend = (calendarDay: string): boolean =>
  ["saturday", "sunday"].includes(computeDayOfWeek(calendarDay));

const averageDays = (recordedDayCount: number, days: readonly DayIntake[]): IntakeAverage => {
  const average = averageAmounts(days.map(({ intake }) => intake));
  const guides = days.flatMap(({ guide }) => guide ?? []);
  const averageGuide = guides.length === days.length ? averageAmounts(guides) : undefined;
  return {
    recordedDayCount,
    averagedDayCount: days.length,
    average,
    differenceFromGuide:
      average === undefined || averageGuide === undefined
        ? undefined
        : mapAmounts((name) => average[name] - averageGuide[name]),
  };
};

const averageAmounts = (amounts: readonly IntakeAmounts[]): IntakeAmounts | undefined =>
  amounts.length === 0
    ? undefined
    : mapAmounts((name) => amounts.reduce((sum, amount) => sum + amount[name], 0) / amounts.length);

const mapAmounts = (compute: (name: keyof IntakeAmounts) => number): IntakeAmounts => ({
  energyKcal: compute("energyKcal"),
  proteinG: compute("proteinG"),
  fatG: compute("fatG"),
  carbohydrateG: compute("carbohydrateG"),
});
