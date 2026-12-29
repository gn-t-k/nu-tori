import type { MainMealSlot } from "../../meal/domain/meal-slot";

export type RecordedEnergyIntake = {
  calendarDay: string;
  kcal: number;
  kcalOfMainSlots: Partial<Record<MainMealSlot, number>>;
};
