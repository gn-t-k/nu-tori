import { match } from "ts-pattern";
import type { MainNutrients } from "../../ingredient/domain/main-nutrients";
import type { NutrientAmount } from "../../ingredient/domain/nutrient-amount";

export const formatNutrients = ({
  energyKcal,
  proteinG,
  fatG,
  carbohydrateG,
}: MainNutrients): string =>
  [
    formatAmount(energyKcal, "", " kcal", 0),
    formatAmount(proteinG, "P ", " g", 1),
    formatAmount(fatG, "F ", " g", 1),
    formatAmount(carbohydrateG, "C ", " g", 1),
  ].join("、");

export const formatAmount = (
  amount: NutrientAmount,
  label: string,
  unit: string,
  fractionDigits: number,
): string =>
  match(amount)
    .with(
      { type: "exactly" },
      ({ value }) => `${label}${formatNumber(value, fractionDigits)}${unit}`,
    )
    .with(
      { type: "at_least" },
      ({ value }) => `${label}${formatNumber(value, fractionDigits)}${unit} 以上`,
    )
    .with({ type: "unknown" }, () => `${label}不明`)
    .exhaustive();

export const formatNumber = (value: number, fractionDigits: number): string =>
  String(Number(value.toFixed(fractionDigits)));
