import { toLabel } from "./to-label";

export type Nutrient = "kcal" | "protein" | "fat" | "carbohydrate" | "salt";

export type HeadingWords = {
  isAnyNutrient: (text: string) => boolean;
  isOwn: (text: string) => boolean;
};

export const energyWord = /[(]?kcal[)]?|カロリー|エネルギー|熱量/u;

const ownWords = {
  protein: /たんぱく|タンパク|蛋白|たん白|protein/u,
  fat: /脂質|脂肪(?!酸)|(?<!saturated|trans)fat(?!ty)/u,
  carbohydrate: /炭水化物|carbohydrate/u,
  salt: /食塩|塩分|salt/u,
} satisfies Record<Exclude<Nutrient, "kcal">, RegExp>;

const nutrientName = new RegExp(
  [
    energyWord,
    ...Object.values(ownWords),
    /kj|脂肪|コレステロール|糖質|糖類|食物繊維|ナトリウム/u,
    /カリウム|カルシウム|マグネシウム|亜鉛|ビタミン|葉酸/u,
  ]
    .map(({ source }) => source)
    .join("|"),
  "u",
);
const unitInParentheses = /[(](?:m|μ)?g[)]/u;

const isNutrientName = (text: string): boolean => nutrientName.test(text);

export const headingWords: Record<Nutrient, HeadingWords> = {
  kcal: {
    isAnyNutrient: (text) => isNutrientName(text) || unitInParentheses.test(text),
    isOwn: (text) => energyWord.test(text) && (text.includes("kcal") || !text.includes("kj")),
  },
  protein: { isAnyNutrient: isNutrientName, isOwn: (text) => ownWords.protein.test(text) },
  fat: { isAnyNutrient: isNutrientName, isOwn: (text) => ownWords.fat.test(text) },
  carbohydrate: {
    isAnyNutrient: isNutrientName,
    isOwn: (text) => ownWords.carbohydrate.test(text),
  },
  salt: { isAnyNutrient: isNutrientName, isOwn: (text) => ownWords.salt.test(text) },
};

export const toHeadingWords = (nutrient: string): HeadingWords => {
  const label = toLabel(nutrient);
  const isOwn = (text: string): boolean => toLabel(text).includes(label);
  return { isAnyNutrient: (text) => isNutrientName(text) || isOwn(text), isOwn };
};

const decoration = /相当量|質|総量|[(](?:kcal|kj|(?:m|μ)?g)[)]|[()・:/※*\d]/gu;

export const isOnlyNutrientName = (text: string): boolean =>
  text.replaceAll(new RegExp(nutrientName, "gu"), "").replaceAll(decoration, "") === "";
