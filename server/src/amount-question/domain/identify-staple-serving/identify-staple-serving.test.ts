import { describe, expect, test } from "vitest";
import type { Ingredient } from "../../../ingredient/domain/ingredient";
import { identifyStapleServing } from "./identify-staple-serving";

type IdentifiedIngredient = Parameters<typeof identifyStapleServing>[1];

describe("材料が、量を聞ける主食か", () => {
  test("ご飯だけの料理と、ご飯を名乗る料理では、茶碗とみなすこと", () => {
    expect([
      identifyIn("白米", 1, cookedRice()),
      identifyIn("ご飯（ふりかけ）", 2, cookedRice()),
      identifyIn("卵かけご飯", 3, cookedRice()),
    ]).toEqual([
      { portion: "rice_in_bowl", servingCount: 1 },
      { portion: "rice_in_bowl", servingCount: 1 },
      { portion: "rice_in_bowl", servingCount: 1 },
    ]);
  });

  test("具と一緒の料理では、丼や皿とみなすこと", () => {
    expect(identifyIn("カレーライス", 5, cookedRice())).toEqual({
      portion: "rice_on_plate",
      servingCount: 1,
    });
  });

  test("食パンでは、枚数を推定のまま持つこと", () => {
    expect(identifyIn("トースト", 2, slicedBread(2, "枚"))).toEqual({
      portion: "sliced_bread",
      servingCount: 2,
    });
  });

  test("枚数の分からない食パンは聞かないこと", () => {
    expect(identifyIn("トースト", 1, slicedBread(120, "g"))).toBeUndefined();
  });

  test("盛り方を選べない料理は聞かないこと", () => {
    const names = ["鮭おにぎり", "にぎり寿司", "幕の内弁当", "卵雑炊"];

    expect(names.filter((name) => identifyIn(name, 3, cookedRice()) !== undefined)).toEqual([]);
  });

  test("栄養成分表示の値を使った材料は聞かないこと", () => {
    expect(
      identifyIn("親子丼", 3, cookedRice({ type: "nutrition_label", labelBasisGrams: 100 })),
    ).toBeUndefined();
  });

  test("主食でない材料は聞かないこと", () => {
    expect(
      identifyIn("親子丼", 3, cookedRice({ type: "food_composition", foodNumber: "11224" })),
    ).toBeUndefined();
  });
});

const identifyIn = (name: string, ingredientCount: number, ingredient: IdentifiedIngredient) =>
  identifyStapleServing({ name, ingredientCount }, ingredient);

const cookedRice = (
  nutrientSource: Ingredient["nutrientSource"] = { type: "food_composition", foodNumber: "01088" },
): IdentifiedIngredient => ({ quantity: 200, unit: "g", nutrientSource });

const slicedBread = (quantity: number, unit: string): IdentifiedIngredient => ({
  quantity,
  unit,
  nutrientSource: { type: "food_composition", foodNumber: "01026" },
});
