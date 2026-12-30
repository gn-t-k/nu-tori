import { readMealsContents } from "../../meal/domain/read-meal-contents";
import type { RecordedEnergyIntake } from "./recorded-energy-intake";
import { toRecordedEnergyIntakes } from "./to-recorded-energy-intakes";

export const readRecordedEnergyIntakes = (
  stores: Parameters<typeof readMealsContents>[0],
  since: Date,
): RecordedEnergyIntake[] =>
  toRecordedEnergyIntakes(readMealsContents(stores, stores.meal.findIdsSentOrEatenSince(since)));
