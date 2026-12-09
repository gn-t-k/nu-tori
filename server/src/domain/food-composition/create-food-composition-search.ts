import type { FoodCompositionEntry } from "./food-composition-entry";

export const createFoodCompositionSearch = (entries: readonly FoodCompositionEntry[]) => {
  const gramsOfEntries = entries.map(
    (entry) => new Set([entry.name, ...entry.aliases].flatMap(toGrams)),
  );
  const documentFrequencies = new Map<string, number>();
  for (const grams of gramsOfEntries) {
    for (const gram of grams) {
      documentFrequencies.set(gram, (documentFrequencies.get(gram) ?? 0) + 1);
    }
  }
  const weightOf = (gram: string): number =>
    Math.log(1 + entries.length / (documentFrequencies.get(gram) ?? 0.5));
  const sumWeights = (grams: Iterable<string>): number => {
    let sum = 0;
    for (const gram of grams) {
      sum += weightOf(gram);
    }
    return sum;
  };

  const indexed = entries.map((entry, index) => {
    const grams = gramsOfEntries[index] ?? new Set<string>();
    return { entry, grams, weight: sumWeights(grams) };
  });
  const byFoodNumber = new Map(entries.map((entry) => [entry.foodNumber, entry]));

  return {
    findCandidates: (query: string, limit: number): FoodCompositionEntry[] => {
      const queryGrams = new Set(toGrams(query));
      const queryWeight = sumWeights(queryGrams);
      if (queryWeight === 0) {
        return [];
      }
      return indexed
        .map(({ entry, grams, weight }) => {
          const shared = [...queryGrams].filter((gram) => grams.has(gram));
          const sharedWeight = sumWeights(shared);
          return {
            entry,
            coverage: sharedWeight / queryWeight,
            precision: sharedWeight / weight,
          };
        })
        .filter(({ coverage }) => coverage > 0)
        .toSorted(
          (a, b) =>
            b.coverage - a.coverage ||
            b.precision - a.precision ||
            compareFoodNumbers(a.entry.foodNumber, b.entry.foodNumber),
        )
        .slice(0, limit)
        .map(({ entry }) => entry);
    },
    findByFoodNumber: (foodNumber: string): FoodCompositionEntry | undefined =>
      byFoodNumber.get(foodNumber),
  };
};

const toGrams = (text: string): string[] =>
  hiraganaToKatakana(text.normalize("NFKC").toLowerCase())
    .split(/[\s<>[\]()（）［］＜＞「」、,・･.。]+/u)
    .flatMap((word) => {
      const characters = Array.from(word);
      if (characters.length <= 1) {
        return characters;
      }
      return characters.slice(1).map((character, index) => `${characters[index]}${character}`);
    });

const hiraganaToKatakana = (text: string): string =>
  text.replaceAll(/[ぁ-ゖ]/gu, (character) =>
    String.fromCodePoint((character.codePointAt(0) ?? 0) + 0x60),
  );

// 食品番号は同じ桁数の数字なので、文字の並びで比べる（実行環境のロケールに左右されない）
const compareFoodNumbers = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
