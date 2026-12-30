import { findDailyGuideForDay } from "../../../daily-guide/domain/find-daily-guide-for-day";
import type { RecordKindStores } from "../../../domain/record-kind-stores";
import { computeMealsNutrientTotal } from "../compute-meals-nutrient-total";
import type { MealContents } from "../meal-contents";
import { type RecordedDay, readDaysToAverage } from "../read-days-to-average";
import {
  averageIntakes,
  type DayIntake,
  type IntakeAmounts,
  type IntakeSummary,
  type IntakeSummaryQuery,
} from "./average-intakes";

export const summarizeIntake = (
  stores: Parameters<typeof readDaysToAverage>[0] & Pick<RecordKindStores, "goal" | "dailyGuide">,
  query: IntakeSummaryQuery,
  today: string,
): IntakeSummary => {
  const { recordedDays, daysToAverage } = readDaysToAverage(stores, query.days, today);
  return averageIntakes(
    recordedDays.map(({ calendarDay }) => calendarDay),
    toDayIntakes(stores, daysToAverage),
    query,
  );
};

const toDayIntakes = (
  stores: Pick<RecordKindStores, "goal" | "dailyGuide">,
  days: readonly RecordedDay[],
): DayIntake[] => {
  const goals = stores.goal.findAll().map((goal) => ({ ...goal, endedOn: goal.closure?.endedOn }));
  const dailyGuides = stores.dailyGuide.findAll();
  return days.flatMap(({ calendarDay, meals }) => {
    const intake = computeKnownIntake(meals);
    return intake === undefined
      ? []
      : [
          {
            calendarDay,
            intake,
            guide: findDailyGuideForDay(calendarDay, goals, dailyGuides)?.dailyGuide,
          },
        ];
  });
};

const computeKnownIntake = (meals: readonly MealContents[]): IntakeAmounts | undefined => {
  const energy = computeMealsNutrientTotal(meals, "energy_kcal");
  const protein = computeMealsNutrientTotal(meals, "protein_g");
  const fat = computeMealsNutrientTotal(meals, "fat_g");
  const carbohydrate = computeMealsNutrientTotal(meals, "carbohydrate_g");
  return energy.type === "exactly" &&
    protein.type === "exactly" &&
    fat.type === "exactly" &&
    carbohydrate.type === "exactly"
    ? {
        energyKcal: energy.value,
        proteinG: protein.value,
        fatG: fat.value,
        carbohydrateG: carbohydrate.value,
      }
    : undefined;
};
