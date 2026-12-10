import { addDays } from "../../domain/add-days";
import { excludePartiallyRecordedDays } from "../../expenditure-estimate/domain/exclude-partially-recorded-days";
import { computeReviewWeekRange } from "./compute-review-week-range";

export const findRecordedMealDays = (
  reviewedMonday: string,
  recordedEnergyIntakes: readonly RecordedEnergyIntake[],
): RecordedEnergyIntake[] => {
  const { weekEnd, isInWeek } = computeReviewWeekRange(reviewedMonday);
  const windowStart = addDays(reviewedMonday, -partialDayWindowDays);
  return excludePartiallyRecordedDays(
    recordedEnergyIntakes.filter(
      ({ calendarDay }) => windowStart <= calendarDay && calendarDay <= weekEnd,
    ),
  ).filter(({ calendarDay }) => isInWeek(calendarDay));
};

type RecordedEnergyIntake = { calendarDay: string; kcal: number };

const partialDayWindowDays = 28;
