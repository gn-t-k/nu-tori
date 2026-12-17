import nutrients from "../../../../shared/nutrients.json";

export type NutrientName = keyof typeof nutrients;

export const isNutrientName = (value: string): value is NutrientName =>
  Object.hasOwn(nutrients, value);
