import type { RecordedEnergyIntake } from "../../../expenditure-estimate/domain/recorded-energy-intake";
import { findRecordedMealDays } from "../find-recorded-meal-days";

export const countReviewedWeekMealDays = (
  reviewedMonday: string,
  recordedEnergyIntakes: readonly RecordedEnergyIntake[],
): number =>
  Math.max(findRecordedMealDays(reviewedMonday, recordedEnergyIntakes).fullyRecordedDays.length, 1);
