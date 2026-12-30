import { toLabel } from "./to-label";

export type Nutrient = "kcal" | "protein" | "fat" | "carbohydrate" | "salt";

export type HeadingWords = {
  isAnyNutrient: (text: string) => boolean;
  isOwn: (text: string) => boolean;
  isWholeName: ((text: string) => boolean) | undefined;
  continuesLongerName: (above: string, text: string) => boolean;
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
const nutrientNames = new RegExp(nutrientName, "gu");
const unitInParentheses = /[(](?:m|μ)?g[)]/u;
const decoration = /相当量|質|総量|[(](?:kcal|kj|(?:m|μ)?g)[)]|[()・:/※*]/gu;

export const isNutrientName = (text: string): boolean => nutrientName.test(text);

export const removeNutrientNames = (text: string): string =>
  text.replaceAll(nutrientNames, "").replaceAll(decoration, "");

export const isOnlyNutrientName = (text: string): boolean =>
  /^\d*$/u.test(removeNutrientNames(text));

const fullNames = new Map([
  ["p", "たんぱく質"],
  ["f", "脂質"],
  ["c", "炭水化物"],
  ["塩", "食塩"],
]);

export const spellOutNutrient = (text: string): string =>
  text.replace(/^[pfc塩](?=(?:[([]?g[)\]]?)?$)/u, (short) => fullNames.get(short) ?? short);

const createHeadingWords = (
  isOwn: HeadingWords["isOwn"],
  isAnyNutrient = isNutrientName,
): HeadingWords => ({
  isAnyNutrient,
  isOwn,
  isWholeName: undefined,
  continuesLongerName: () => false,
});

export const headingWords: Record<Nutrient, HeadingWords> = {
  kcal: createHeadingWords(
    (text) => energyWord.test(text) && (text.includes("kcal") || !text.includes("kj")),
    (text) => isNutrientName(text) || unitInParentheses.test(text),
  ),
  protein: createHeadingWords((text) => ownWords.protein.test(text)),
  fat: createHeadingWords((text) => ownWords.fat.test(text)),
  carbohydrate: createHeadingWords((text) => ownWords.carbohydrate.test(text)),
  salt: createHeadingWords((text) => ownWords.salt.test(text)),
};

export const basicNutrients = [
  "kcal",
  "protein",
  "fat",
  "carbohydrate",
  "salt",
] as const satisfies readonly Nutrient[];

export const findBasicNutrient = (name: string): Nutrient | undefined =>
  basicNutrients.find((nutrient) => headingWords[nutrient].isOwn(name));

export const toHeadingWords = (nutrient: string, allNutrients: readonly string[]): HeadingWords => {
  const label = toLabel(nutrient);
  const longerNames = allNutrients
    .map(toLabel)
    .filter((other) => other !== label && other.includes(label));
  const isOwn = (text: string): boolean => {
    const written = toLabel(text);
    return (
      includesWholeWord(written, label) && !longerNames.some((longer) => written.includes(longer))
    );
  };
  const isWholeName = (text: string): boolean => toLabel(removeUnitAtEnd(text)) === label;
  return {
    isAnyNutrient: (text) => isNutrientName(text) || isOwn(text),
    isOwn,
    isWholeName,
    continuesLongerName: (above, text) =>
      longerNames.some(
        (longer) => toLabel(above + text).includes(longer) && !toLabel(above).includes(longer),
      ),
  };
};

export const removeUnitAtEnd = (text: string): string => text.replace(unitAtEnd, "");

export const readUnitAtEnd = (text: string): string | undefined => unitAtEnd.exec(text)?.[1];

const unitAtEnd = /[([]?(kcal|kj|(?:m|μ)?g|ml|%)[)\]]?$/u;

const includesWholeWord = (written: string, label: string): boolean => {
  const next = written.at(written.indexOf(label) + label.length) ?? "";
  return written.includes(label) && !(/[a-z\d]$/u.test(label) && /\d/u.test(next));
};
