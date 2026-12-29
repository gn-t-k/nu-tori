import { computeNutrientTotal } from "../../ingredient/domain/compute-nutrient-total";
import type { NutrientAmount } from "../../ingredient/domain/nutrient-amount";
import { computeEatenDay } from "../../meal/domain/compute-eaten-day";
import { formatEatenAt } from "../../meal/domain/format-eaten-at";
import type { MealContents } from "../../meal/domain/meal-contents";
import { computeMealSlot } from "../../meal/domain/meal-slot";
import type { RecordedEnergyIntake } from "./recorded-energy-intake";

export const toRecordedEnergyIntakes = (meals: readonly MealContents[]): RecordedEnergyIntake[] => {
  const intakeOfDays = new Map<string, RecordedEnergyIntake>();
  const daysWithUnknownEnergy = new Set<string>();
  for (const contents of meals) {
    const calendarDay = computeEatenDay(contents.meal);
    const energy = computeMealEnergy(contents);
    if (energy.type === "exactly") {
      const intake = intakeOfDays.get(calendarDay) ?? { calendarDay, kcal: 0, kcalOfMainSlots: {} };
      const slot = computeMealSlot(formatEatenAt(contents.meal).slice("YYYY-MM-DDT".length));
      intakeOfDays.set(calendarDay, {
        calendarDay,
        kcal: intake.kcal + energy.value,
        kcalOfMainSlots:
          slot === "間食"
            ? intake.kcalOfMainSlots
            : {
                ...intake.kcalOfMainSlots,
                [slot]: (intake.kcalOfMainSlots[slot] ?? 0) + energy.value,
              },
      });
    } else {
      daysWithUnknownEnergy.add(calendarDay);
    }
  }
  return [...intakeOfDays.values()].filter(
    ({ calendarDay }) => !daysWithUnknownEnergy.has(calendarDay),
  );
};

const computeMealEnergy = ({ estimation, dishes }: MealContents): NutrientAmount =>
  estimation === "awaiting" ||
  (estimation === "failed" && dishes.length === 0) ||
  dishes.some(
    ({ hasFailedReestimation, keepsOnlyAddedIngredients }) =>
      hasFailedReestimation || keepsOnlyAddedIngredients,
  )
    ? { type: "unknown" }
    : computeNutrientTotal(
        dishes.flatMap(({ ingredients }) => ingredients),
        "energy_kcal",
      );
