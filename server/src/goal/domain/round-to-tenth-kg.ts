import { floatingPointTolerance } from "../../domain/floating-point-tolerance";

export const roundToTenthKg = (weightKg: number, rounding: "ceil" | "floor" | "round"): number => {
  const tolerance = { ceil: -floatingPointTolerance, floor: floatingPointTolerance, round: 0 }[
    rounding
  ];
  return Math[rounding](weightKg * 10 + tolerance) / 10;
};
