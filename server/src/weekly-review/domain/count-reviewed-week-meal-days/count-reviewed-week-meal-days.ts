import { findRecordedMealDays } from "../find-recorded-meal-days";
import { minimumMealDays } from "../minimum-meal-days";

export const countReviewedWeekMealDays = (
  reviewedMonday: string,
  recordedEnergyIntakes: readonly { calendarDay: string; kcal: number }[],
): number =>
  Math.max(findRecordedMealDays(reviewedMonday, recordedEnergyIntakes).length, minimumMealDays);
