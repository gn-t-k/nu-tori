import type { NutrientName } from "./nutrient-name";

// 「-」・Tr・(0) の扱いは #188 の「成分表のデータファイル」で決めた
export type FoodCompositionEntry = {
  // 成分表の食品番号は先頭の 0 を含む 5 桁
  foodNumber: string;
  name: string;
  aliases: readonly string[];
  nutrients: Readonly<Partial<Record<NutrientName, number>>>;
};
