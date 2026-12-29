import { beforeEach, describe, expect, test } from "vitest";
import testCases from "../../../../../shared/nutrient-totals.test-cases.json";
import { isNutrientName } from "../../../domain/food-composition/nutrient-name";
import type { IngredientNutrientSource } from "../ingredient";
import { computeNutrientTotal } from "./index";

describe("栄養の合計", () => {
  test.for(testCases)(
    "$name とき、値の分かる材料の分を足し、不明が混じれば以上、すべて不明なら不明になること",
    ({ ingredients, totals }) => {
      const parsedIngredients = ingredients.map((ingredient) => ({
        ...ingredient,
        nutrientSource: toNutrientSource(ingredient.nutrientSource),
      }));

      for (const [name, expected] of Object.entries(totals)) {
        if (!isNutrientName(name)) {
          throw new Error(`知らない栄養の名前: ${name}`);
        }
        expect(computeNutrientTotal(parsedIngredients, name)).toEqual(expected);
      }
    },
  );

  describe("自分で栄養を入れた材料の量を、入れたときの1.5倍に直してあるとき", () => {
    test("入れた値を1.5倍にすること", () => {
      expect(
        computeNutrientTotal(
          [
            {
              quantity: 3,
              edibleGramsPerUnit: 1,
              nutrientSource: { type: "entered", basisGrams: 2 },
              nutrients: { energy_kcal: 720 },
            },
          ],
          "energy_kcal",
        ),
      ).toEqual({ type: "exactly", value: 1080 });
    });
  });

  describe("店の公表値の材料を、半分だけ食べたとき", () => {
    let ingredients: Parameters<typeof computeNutrientTotal>[0];
    beforeEach(() => {
      ingredients = [
        {
          quantity: 0.5,
          edibleGramsPerUnit: 1,
          nutrientSource: {
            type: "shop_published",
            publication: {
              shop: "見本屋",
              item: "見本丼",
              section: undefined,
              size: "並盛",
              url: "https://mihonya.example/nutrition.pdf",
              checkedAt: new Date("2026-12-01T00:00:00Z"),
              valuesChangedAt: new Date("2026-11-20T00:00:00Z"),
            },
          },
          nutrients: { energy_kcal: 650 },
        },
      ];
    });

    test("1食の値を半分にすること", () => {
      expect(computeNutrientTotal(ingredients, "energy_kcal")).toEqual({
        type: "exactly",
        value: 325,
      });
    });

    test("店が公表していない栄養は、0 でなく不明にすること", () => {
      expect(computeNutrientTotal(ingredients, "salt_equivalent_g")).toEqual({ type: "unknown" });
    });
  });
});

const toNutrientSource = (source: {
  type: string;
  labelBasisGrams?: number;
  foodNumber?: string;
}): IngredientNutrientSource => {
  if (source.type === "nutrition_label" && source.labelBasisGrams !== undefined) {
    return { type: "nutrition_label", labelBasisGrams: source.labelBasisGrams };
  }
  if (source.type === "food_composition" && source.foodNumber !== undefined) {
    return { type: "food_composition", foodNumber: source.foodNumber };
  }
  if (source.type === "estimated") {
    return { type: "estimated" };
  }
  throw new Error(`読めない出どころ: ${source.type}`);
};
