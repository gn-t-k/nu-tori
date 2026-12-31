import type { FoodCompositionEntry } from "./food-composition-entry";
import { loadFoodComposition } from "./load-food-composition";

export type FoodQuery = { words: string; edibleGrams: number };

export type FoundFoods = {
  words: string;
  edibleGrams: number;
  foods: { name: string; nutrients: FoodCompositionEntry["nutrients"] }[];
};

export const findFoods = (queries: readonly FoodQuery[]): FoundFoods[] =>
  queries.map(({ words, edibleGrams }) => ({
    words,
    edibleGrams,
    foods: loadFoodComposition()
      .findCandidates(words, candidatesPerQuery)
      .map(({ name, nutrients }) => ({
        // 成分表の食品名は階層を全角スペースでつなぐ
        name: name.replaceAll("　", " "),
        nutrients: scaleFromPer100Grams(nutrients, edibleGrams),
      })),
  }));

const candidatesPerQuery = 8;

const scaleFromPer100Grams = (
  nutrients: FoodCompositionEntry["nutrients"],
  grams: number,
): FoodCompositionEntry["nutrients"] =>
  Object.fromEntries(
    Object.entries(nutrients).map(([name, value]) => [name, (value * grams) / 100]),
  );
