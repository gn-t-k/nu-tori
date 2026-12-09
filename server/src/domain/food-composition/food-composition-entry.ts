import type { NutrientName } from "./nutrient-name";

export type FoodCompositionEntry = {
  foodNumber: string;
  name: string;
  aliases: readonly string[];
  nutrients: Readonly<Partial<Record<NutrientName, number>>>;
};
