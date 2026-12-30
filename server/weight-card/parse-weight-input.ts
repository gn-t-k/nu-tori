import { weightKilograms } from "../../shared/accepted-ranges.json";

// 全角の数字と、小数点の代わりに打たれた句読点やカンマも受け、0.1 kg の刻みに丸める
export const parseWeightInput = (input: string): number | undefined => {
  const normalized = input
    .normalize("NFKC")
    .trim()
    .replace(/\s*kg$/iu, "")
    .replace(/[,、。]/u, ".");
  if (!/^\d+(\.\d*)?$/u.test(normalized)) {
    return undefined;
  }
  const weight = roundToStep(Number(normalized));
  return isAccepted(weight) ? weight : undefined;
};

export const stepWeight = (weight: number, steps: -1 | 1): number => {
  const stepped = roundToStep(weight + steps * 0.1);
  return isAccepted(stepped) ? stepped : weight;
};

export const formatWeight = (weight: number): string => weight.toFixed(1);

const isAccepted = (weight: number): boolean =>
  weightKilograms.minimum <= weight && weight <= weightKilograms.maximum;

const roundToStep = (weight: number): number => Math.round(weight * 10) / 10;
