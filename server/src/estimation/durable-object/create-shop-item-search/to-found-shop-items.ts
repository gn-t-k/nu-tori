import type { z } from "zod";
import nutrients from "../../../../../shared/nutrients.json";
import type { NutrientName } from "../../../domain/food-composition/nutrient-name";
import type { FoundShopItems, ShopItemSize } from "../../domain/search-shop-item";
import type { foundAnswerSchema } from "./search-answer-schema";

type FoundAnswer = z.output<typeof foundAnswerSchema>;
type AnsweredSize = FoundAnswer["items"][number]["sizes"][number];

export const toFoundShopItems = ({
  match,
  items,
  omittedItems,
  source,
}: FoundAnswer): FoundShopItems => ({
  match,
  items: items.map(({ name, section, sizes }) => ({
    name,
    section: section ?? undefined,
    sizes: sizes.map((size) => ({
      size: size.size ?? undefined,
      valuesChangedAt: size.valuesChangedAt,
      nutrients: toNutrients(size),
    })),
  })),
  omittedItems,
  shop: source.shop,
  url: source.url,
  checkedAt: source.checkedAt,
});

const toNutrients = ({
  kcal,
  protein,
  fat,
  carbohydrate,
  salt,
  others,
}: AnsweredSize): ShopItemSize["nutrients"] => ({
  ...Object.fromEntries(others.filter(isOnlyOneOfItsNutrient).flatMap(toNutrientEntry)),
  energy_kcal: kcal,
  ...(protein === null ? {} : { protein_g: protein }),
  ...(fat === null ? {} : { fat_g: fat }),
  ...(carbohydrate === null ? {} : { carbohydrate_g: carbohydrate }),
  ...(salt === null ? {} : { salt_equivalent_g: salt }),
});

type OtherNutrient = AnsweredSize["others"][number];

// 総量と水溶性のように分けて書かれた栄養は、どちらがその栄養の値か決められない
const isOnlyOneOfItsNutrient = (
  { nutrient }: OtherNutrient,
  _index: number,
  others: readonly OtherNutrient[],
): boolean =>
  others.filter((other) => toNutrientName(other.nutrient) === toNutrientName(nutrient)).length ===
  1;

const toNutrientName = (nutrient: string): NutrientName | undefined =>
  nutrientNames.get(nutrient.normalize("NFKC").replaceAll(/\(.*?\)|\s/gu, ""));

const toNutrientEntry = ({ nutrient, amount, unit }: OtherNutrient): [NutrientName, number][] => {
  const name = toNutrientName(nutrient);
  if (name === undefined) {
    return [];
  }
  const from = microgramsPerUnit.get(unit.normalize("NFKC"));
  const to = microgramsPerUnit.get(nutrients[name].unit.normalize("NFKC"));
  return from === undefined || to === undefined
    ? []
    : [[name, from === to ? amount : (amount * from) / to]];
};

const microgramsPerUnit: ReadonlyMap<string, number> = new Map([
  ["g", 1_000_000],
  ["mg", 1_000],
  // NFKC で、2通りのマイクロの字がこの字にそろう
  ["μg", 1],
]);

const nutrientNames: ReadonlyMap<string, NutrientName> = new Map([
  ["食物繊維", "fiber_g"],
  ["コレステロール", "cholesterol_mg"],
  ["カリウム", "potassium_mg"],
  ["カルシウム", "calcium_mg"],
  ["マグネシウム", "magnesium_mg"],
  ["リン", "phosphorus_mg"],
  ["鉄", "iron_mg"],
  ["鉄分", "iron_mg"],
  ["亜鉛", "zinc_mg"],
  ["銅", "copper_mg"],
  ["マンガン", "manganese_mg"],
  ["ヨウ素", "iodine_ug"],
  ["セレン", "selenium_ug"],
  ["クロム", "chromium_ug"],
  ["モリブデン", "molybdenum_ug"],
  ["ビタミンA", "vitamin_a_ug"],
  ["ビタミンD", "vitamin_d_ug"],
  ["ビタミンE", "vitamin_e_mg"],
  ["ビタミンK", "vitamin_k_ug"],
  ["ビタミンB1", "vitamin_b1_mg"],
  ["ビタミンB2", "vitamin_b2_mg"],
  ["ナイアシン", "niacin_mg"],
  ["ビタミンB6", "vitamin_b6_mg"],
  ["ビタミンB12", "vitamin_b12_ug"],
  ["葉酸", "folate_ug"],
  ["パントテン酸", "pantothenic_acid_mg"],
  ["ビオチン", "biotin_ug"],
  ["ビタミンC", "vitamin_c_mg"],
  ["水分", "water_g"],
]);
