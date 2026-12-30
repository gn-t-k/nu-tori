import type { CalendarDayRange } from "../../../domain/calendar-day-range";
import { computeKnownIntake } from "../compute-known-intake";
import { readDaysToAverage } from "../read-days-to-average";
import { type NutrientSummary, summarizeNutrientsOfDays } from "./summarize-nutrients-of-days";
import type { SummarizedNutrientName } from "./summarized-nutrient-names";

export type NutrientSummaryQuery = {
  days: CalendarDayRange;
  nutrients: readonly SummarizedNutrientName[];
};

export const summarizeNutrients = (
  stores: Parameters<typeof readDaysToAverage>[0],
  { days, nutrients }: NutrientSummaryQuery,
  today: string,
): NutrientSummary => {
  const { recordedDays, daysToAverage } = readDaysToAverage(stores, days, today);
  return summarizeNutrientsOfDays(
    recordedDays,
    daysToAverage.filter(({ meals }) => computeKnownIntake(meals) !== undefined),
    nutrients,
  );
};
