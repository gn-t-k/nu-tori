import { floatingPointTolerance } from "../../domain/floating-point-tolerance";

export const roundToFiftyKcal = (energyKcal: number): number =>
  Math.round(energyKcal / 50 + floatingPointTolerance) * 50;
