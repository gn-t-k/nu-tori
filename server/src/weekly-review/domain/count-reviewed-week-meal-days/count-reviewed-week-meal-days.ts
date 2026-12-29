import type { RecordedEnergyIntake } from "../../../expenditure-estimate/domain/recorded-energy-intake";
import type { MissingMealAnswerOfSlots } from "../../../missing-meal-question/domain/missing-meal-question";
import { findRecordedMealDays } from "../find-recorded-meal-days";

export const countReviewedWeekMealDays = (
  reviewedMonday: string,
  recordedEnergyIntakes: readonly RecordedEnergyIntake[],
  missingMealAnswers: MissingMealAnswerOfSlots,
): number =>
  Math.max(
    findRecordedMealDays(reviewedMonday, recordedEnergyIntakes, missingMealAnswers)
      .fullyRecordedDays.length,
    1,
  );
