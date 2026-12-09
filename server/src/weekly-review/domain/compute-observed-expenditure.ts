import { kilocaloriesPerKilogram } from "../../domain/kilocalories-per-kilogram";

export const computeObservedExpenditure = ({
  averageEnergyIntakeKcal,
  actualWeightChangeKg,
  weightChangeDayCount,
}: {
  averageEnergyIntakeKcal: number;
  actualWeightChangeKg: number;
  weightChangeDayCount: number;
}): number =>
  averageEnergyIntakeKcal - (kilocaloriesPerKilogram * actualWeightChangeKg) / weightChangeDayCount;
