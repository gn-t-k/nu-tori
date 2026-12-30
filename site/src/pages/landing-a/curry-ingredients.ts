import { exampleDay } from "./example-day";

const energyKcalPer100g: Partial<Record<string, number>> = {
  ご飯: 156,
  "牛肉（かた）": 160,
  カレールウ: 474,
  じゃがいも: 71,
  福神漬: 137,
  たまねぎ: 30,
  にんじん: 28,
};

export const curryIngredients = (() => {
  const { ingredients, totals } = exampleDay.curry;
  const withEnergy = ingredients.map(({ name, quantity }) => {
    const per100g = energyKcalPer100g[name];
    if (per100g === undefined) {
      throw new Error(`LP のカレーの材料に、100 g あたりのカロリーが無い: ${name}`);
    }
    return { name, grams: quantity, per100g };
  });
  const sum = withEnergy.reduce((total, { grams, per100g }) => total + (grams * per100g) / 100, 0);
  if (Math.abs(sum - totals.energyKcal) >= 1) {
    throw new Error(`LP のカレーの材料の合計 ${sum} が、見本の ${totals.energyKcal} と合わない`);
  }
  return withEnergy.toSorted((a, b) => b.grams * b.per100g - a.grams * a.per100g);
})();
