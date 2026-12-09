import { computeEstimationStatus } from "../../estimation/domain/compute-estimation-status";
import type { EstimationSchedule } from "../../estimation/domain/estimation-schedule";
import type { MealEstimationStatus } from "./meal-estimation-status";

export const computeMealEstimationStatus = (
  schedules: readonly EstimationSchedule[],
): MealEstimationStatus => computeEstimationStatus(schedules) ?? "awaiting_photos";
