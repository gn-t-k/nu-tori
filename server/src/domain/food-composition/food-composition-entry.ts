import type { NutrientName } from "./nutrient-name";

// 成分表の「-」（不明）の項目は持たず、Tr と (0) は 0 にする
export type FoodCompositionEntry = {
  // 成分表の食品番号は先頭の 0 を含む 5 桁
  foodNumber: string;
  name: string;
  aliases: readonly string[];
  nutrients: Readonly<Partial<Record<NutrientName, number>>>;
};
