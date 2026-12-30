import { addDays } from "../../src/domain/add-days";
import { computeDayOfWeek } from "../../src/domain/compute-day-of-week";
import { countDaysBetween } from "../../src/domain/count-days-between";
import type { DayIntake } from "../../src/meal/domain/summarize-intake";

const yesterday = "2026-10-09";

const listDaysFrom = (firstDay: string): string[] =>
  Array.from({ length: countDaysBetween(firstDay, yesterday) + 1 }, (_, index) =>
    addDays(firstDay, index),
  );

const augustAndSeptemberKcal = 2050;
const octoberKcal = 1780;
const weekendExtraKcal = 420;

const intakes: readonly DayIntake[] = listDaysFrom("2026-08-01").map((calendarDay) => {
  const isWeekend = ["saturday", "sunday"].includes(computeDayOfWeek(calendarDay));
  const energyKcal =
    (calendarDay < "2026-10-01" ? augustAndSeptemberKcal : octoberKcal) +
    (isWeekend ? weekendExtraKcal : 0);
  return {
    calendarDay,
    intake: {
      energyKcal,
      proteinG: 82,
      fatG: isWeekend ? 82 : 61,
      carbohydrateG: Math.round((energyKcal - 82 * 4 - (isWeekend ? 82 : 61) * 9) / 4),
    },
    guide: undefined,
  };
});

const weightOn = (calendarDay: string): number =>
  calendarDay < "2026-07-01"
    ? 70.5 + 0.01 * countDaysBetween("2026-01-04", calendarDay)
    : 72.4 - 0.042 * countDaysBetween("2026-07-01", calendarDay);

const weights: readonly { calendarDay: string; weightKg: number }[] = listDaysFrom("2026-01-04")
  .filter((_, index) => index % 2 === 0)
  .map((calendarDay) => ({
    calendarDay,
    weightKg: calendarDay === "2026-03-15" ? 66.9 : Number(weightOn(calendarDay).toFixed(1)),
  }));

export const evalPastRecords = { intakes, weights };
