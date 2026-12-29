import type { CorrectableQuantity } from "./correctable-meal";

export const convertToRecordedUnit = (
  stated: { quantity: number; unit: string },
  recorded: Pick<CorrectableQuantity, "unit" | "gramsPerUnit">,
): number | undefined => {
  const statedUnit = normalizeUnit(stated.unit);
  const recordedUnit = normalizeUnit(recorded.unit);
  if (statedUnit === recordedUnit || stated.quantity === 0) {
    return stated.quantity;
  }
  const statedGrams = gramsPerMeasuringUnit.get(statedUnit);
  const recordedGrams = gramsPerMeasuringUnit.get(recordedUnit) ?? recorded.gramsPerUnit;
  return statedGrams !== undefined && recordedGrams > 0
    ? (stated.quantity * statedGrams) / recordedGrams
    : undefined;
};

const normalizeUnit = (unit: string): string => unit.normalize("NFKC").trim().toLowerCase();

const gramsPerMeasuringUnit: ReadonlyMap<string, number> = new Map([
  ["g", 1],
  ["グラム", 1],
  ["kg", 1000],
  ["キロ", 1000],
  ["ml", 1],
  ["cc", 1],
  ["ミリリットル", 1],
  ["l", 1000],
  ["リットル", 1000],
]);
