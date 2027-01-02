import { beforeEach, describe, expect, test } from "vitest";
import { generateRecordId } from "../../../domain/record-id";
import type { MealPhotoArchive } from "../../../meal/domain/meal-photo-archive";
import { mockMealPhotoArchiveOk } from "../../../meal/domain/meal-photo-archive.mock";
import type { BegunEstimationAttempt } from "../begin-estimation-attempts";
import { LlmCallError } from "../../../domain/llm-call-error";
import { LlmCallInvalidResponseError } from "../../../domain/llm-call-invalid-response-error";
import type { EstimationProvider, IdentifiedDishes } from "../estimation-provider";
import { mockEstimationProviderError, mockEstimationProviderOk } from "../estimation-provider.mock";
import type { SearchShopItem } from "../search-shop-item";
import { mockSearchShopItemError, mockSearchShopItemOk } from "../search-shop-item.mock";
import { createFoundShopItems } from "../testing/create-found-shop-items";
import { computeNutrientTotal } from "../../../ingredient/domain/compute-nutrient-total";
import { runEstimationAttempt } from "./index";

const saturdayMorningInTokyo = Date.UTC(2026, 9, 9, 23, 30);

const udon: IdentifiedDishes["dishes"][number] = {
  name: "かけうどん",
  quantity: 1,
  unit: "杯",
  ingredients: [
    {
      name: "うどん",
      quantity: 200,
      unit: "g",
      edibleGrams: 200,
      foodCompositionQuery: "うどん ゆで",
      nutritionLabel: undefined,
    },
  ],
};

const bowlOfShop: IdentifiedDishes["dishes"][number] = {
  name: "見本丼",
  quantity: 1,
  unit: "杯",
  ingredients: [
    {
      name: "ご飯",
      quantity: 250,
      unit: "g",
      edibleGrams: 250,
      foodCompositionQuery: "ご飯",
      nutritionLabel: undefined,
    },
  ],
  shopItem: { shop: "見本屋", item: "見本丼", size: "並盛", servings: 1 },
};

const setOfShop = { shop: "見本屋", item: "見本丼セット", size: undefined, servings: 1 };

const bread: IdentifiedDishes["dishes"][number] = {
  name: "トースト",
  quantity: 1,
  unit: "枚",
  ingredients: [
    {
      name: "食パン",
      quantity: 1,
      unit: "枚",
      edibleGrams: 60,
      foodCompositionQuery: "こむぎ 食パン",
      nutritionLabel: undefined,
    },
  ],
};

const greenTea: IdentifiedDishes["dishes"][number] = {
  name: "緑茶",
  quantity: 1,
  unit: "本",
  ingredients: [
    {
      name: "緑茶",
      quantity: 1,
      unit: "本",
      edibleGrams: 500,
      foodCompositionQuery: "せん茶 浸出液",
      nutritionLabel: {
        basisGrams: 100,
        basisGramsEstimated: false,
        nutrients: { energy_kcal: 0 },
      },
    },
  ],
};

const ramen = ({
  basisGramsEstimated,
}: {
  basisGramsEstimated: boolean;
}): IdentifiedDishes["dishes"][number] => ({
  name: "〇〇ラーメン",
  quantity: 1,
  unit: "食",
  ingredients: [
    {
      name: "〇〇ラーメン",
      quantity: 1,
      unit: "食",
      edibleGrams: 30,
      foodCompositionQuery: "中華めん",
      nutritionLabel: { basisGrams: 30, basisGramsEstimated, nutrients: { energy_kcal: 500 } },
    },
  ],
});

describe("推定の試み", () => {
  let archive: MealPhotoArchive;
  let searchShopItem: SearchShopItem;
  let photographedMeal: Pick<BegunEstimationAttempt, "photoIds" | "target" | "personalNotes">;
  let writtenMeal: Pick<BegunEstimationAttempt, "photoIds" | "target" | "personalNotes">;
  beforeEach(() => {
    archive = mockMealPhotoArchiveOk();
    searchShopItem = mockSearchShopItemError();
    photographedMeal = {
      photoIds: [generateRecordId()],
      personalNotes: [],
      target: { type: "meal", caption: undefined },
    };
    writtenMeal = {
      photoIds: [],
      personalNotes: [],
      target: {
        type: "written_meal",
        sentText: {
          body: "食べたもの",
          sentAt: new Date(saturdayMorningInTokyo),
          timeZone: "Asia/Tokyo",
        },
      },
    };
  });

  describe("写真の食事で、提供元が料理ありで答えたとき", () => {
    let provider: ReturnType<typeof mockEstimationProviderOk>;
    beforeEach(() => {
      provider = mockEstimationProviderOk();
    });

    test("料理ごとに、材料の栄養の出どころと基準あたりの栄養の値を、成分表・AI の推定・栄養成分表示から決めること", async () => {
      expect(
        await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
      ).toMatchObject({
        result: "succeeded",
        dishes: [
          {
            name: "親子丼",
            quantity: 1,
            unit: "杯",
            ingredients: [
              {
                name: "鶏もも肉",
                quantity: 80,
                unit: "g",
                edibleGramsPerUnit: 1,
                nutrientSource: { type: "food_composition", foodNumber: "11225" },
                // 成分表の (0) は 0 の値にし、「-」（ヨウ素・セレン・クロム・モリブデン・ビオチン）は持たない
                nutrients: {
                  energy_kcal: 145,
                  protein_g: 21.5,
                  fat_g: 4.5,
                  carbohydrate_g: 0,
                  fiber_g: 0,
                  salt_equivalent_g: 0.2,
                  cholesterol_mg: 120,
                  potassium_mg: 380,
                  calcium_mg: 7,
                  magnesium_mg: 29,
                  phosphorus_mg: 220,
                  iron_mg: 0.9,
                  zinc_mg: 2.6,
                  copper_mg: 0.06,
                  manganese_mg: 0.01,
                  vitamin_a_ug: 13,
                  vitamin_d_ug: 0,
                  vitamin_e_mg: 0.3,
                  vitamin_k_ug: 29,
                  vitamin_b1_mg: 0.14,
                  vitamin_b2_mg: 0.23,
                  niacin_mg: 6.7,
                  vitamin_b6_mg: 0.37,
                  vitamin_b12_ug: 0.4,
                  folate_ug: 10,
                  pantothenic_acid_mg: 1.33,
                  vitamin_c_mg: 3,
                  water_g: 68.1,
                },
              },
              {
                name: "ご飯",
                quantity: 200,
                unit: "g",
                edibleGramsPerUnit: 1,
                nutrientSource: { type: "estimated" },
                nutrients: {
                  energy_kcal: 156,
                  protein_g: 2.5,
                  fat_g: 0.3,
                  carbohydrate_g: 37.1,
                  fiber_g: 1.5,
                  salt_equivalent_g: 0,
                },
              },
            ],
          },
          {
            name: "緑茶",
            quantity: 1,
            unit: "本",
            ingredients: [
              {
                name: "緑茶",
                quantity: 1,
                unit: "本",
                edibleGramsPerUnit: 500,
                nutrientSource: { type: "nutrition_label", labelBasisGrams: 100 },
                nutrients: { energy_kcal: 0, protein_g: 0, salt_equivalent_g: 0.02 },
              },
            ],
          },
        ],
        writtenMeals: undefined,
      });
    });

    test("② に、栄養成分表示の無い材料だけを、① が返した順に渡すこと", async () => {
      await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal);
      expect(
        provider.matchIngredients.mock.calls.map(([{ ingredients }]) =>
          ingredients.map(({ name, foodCompositionQuery }) => ({ name, foodCompositionQuery })),
        ),
      ).toEqual([
        [
          { name: "鶏もも肉", foodCompositionQuery: "にわとり 若どり もも 皮なし 焼き" },
          { name: "ご飯", foodCompositionQuery: "ご飯" },
        ],
      ]);
    });
  });

  describe("返った中身の検証", () => {
    describe("① が、料理を 0 件で返したとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({ identifiedDishes: { dishes: [] } });
      });

      test("料理の無い、通った試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "succeeded",
          dishes: [],
        });
      });
    });

    describe("① が、量が 2 個で、食べた分の可食部の g が 100 の材料を返したとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedDishes: {
            dishes: [
              {
                name: "ゆで卵",
                quantity: 2,
                unit: "個",
                ingredients: [
                  {
                    name: "卵",
                    quantity: 2,
                    unit: "個",
                    edibleGrams: 100,
                    foodCompositionQuery: "鶏卵 全卵 ゆで",
                    nutritionLabel: undefined,
                  },
                ],
              },
            ],
          },
        });
      });

      test("1単位あたりの可食部の g を、食べた分の g を量で割った 50 にすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "succeeded",
          dishes: [{ ingredients: [{ quantity: 2, unit: "個", edibleGramsPerUnit: 50 }] }],
        });
      });
    });

    describe("① が返した材料の、食べた分の可食部の g が 0 のとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedDishes: {
            dishes: [
              {
                ...udon,
                ingredients: udon.ingredients.map((noodle) => ({ ...noodle, edibleGrams: 0 })),
              },
            ],
          },
        });
      });

      test("① で確かめに通らない試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "invalid_response",
          failedStage: "identify_dishes",
        });
      });
    });

    describe("① が返した料理の量が 0 のとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedDishes: { dishes: [{ ...udon, quantity: 0 }] },
        });
      });

      test("① で確かめに通らない試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "invalid_response",
          failedStage: "identify_dishes",
        });
      });
    });

    describe("① が返した料理に材料が無いとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedDishes: { dishes: [{ ...udon, ingredients: [] }] },
        });
      });

      test("① で確かめに通らない試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "invalid_response",
          failedStage: "identify_dishes",
        });
      });
    });

    describe("① が返した材料の名前が空白だけのとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedDishes: {
            dishes: [
              {
                ...udon,
                ingredients: udon.ingredients.map((ingredient) => ({ ...ingredient, name: " " })),
              },
            ],
          },
        });
      });

      test("① で確かめに通らない試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "invalid_response",
          failedStage: "identify_dishes",
        });
      });
    });

    describe("① が返した栄養成分表示に、知らない栄養の項目があるとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedDishes: {
            dishes: [
              {
                ...greenTea,
                ingredients: greenTea.ingredients.map((ingredient) => ({
                  ...ingredient,
                  nutritionLabel: {
                    basisGrams: 100,
                    basisGramsEstimated: false,
                    nutrients: { caffeine_mg: 20 },
                  },
                })),
              },
            ],
          },
        });
      });

      test("① で確かめに通らない試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "invalid_response",
          failedStage: "identify_dishes",
        });
      });
    });

    describe("① が返した栄養成分表示のエネルギーが、基準 50 g あたり 600 kcal（100 g あたり 1,200 kcal）のとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedDishes: {
            dishes: [
              {
                ...greenTea,
                ingredients: greenTea.ingredients.map((ingredient) => ({
                  ...ingredient,
                  nutritionLabel: {
                    basisGrams: 50,
                    basisGramsEstimated: false,
                    nutrients: { energy_kcal: 600 },
                  },
                })),
              },
            ],
          },
        });
      });

      test("通った試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "succeeded",
        });
      });
    });

    describe("① が返した栄養成分表示のエネルギーが、基準 50 g あたり 600.5 kcal（100 g あたり 1,201 kcal）のとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedDishes: {
            dishes: [
              {
                ...greenTea,
                ingredients: greenTea.ingredients.map((ingredient) => ({
                  ...ingredient,
                  nutritionLabel: {
                    basisGrams: 50,
                    basisGramsEstimated: false,
                    nutrients: { energy_kcal: 600.5 },
                  },
                })),
              },
            ],
          },
        });
      });

      test("① で確かめに通らない試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "invalid_response",
          failedStage: "identify_dishes",
        });
      });
    });

    describe("① が、基準の g が見積もりの「1食あたり」の表示（1食 30 g と見積もり・500 kcal。100 g あたり約 1,667 kcal）を返したとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedDishes: { dishes: [ramen({ basisGramsEstimated: true })] },
        });
      });

      test("通った試みにし、材料の栄養を表示どおりの 500 kcal にすること", async () => {
        const attempt = await runEstimationAttempt(
          { archive, provider, searchShopItem },
          photographedMeal,
        );
        if (attempt.result !== "succeeded") {
          throw new Error(`通った試みでない: ${attempt.result}`);
        }
        const ingredients = attempt.dishes.flatMap((dish) => dish.ingredients);
        expect(computeNutrientTotal(ingredients, "energy_kcal")).toEqual({
          type: "exactly",
          value: 500,
        });
      });

      test("見積もりの旗を記録に残さず、材料の出どころを表示の基準の g だけにすること", async () => {
        const attempt = await runEstimationAttempt(
          { archive, provider, searchShopItem },
          photographedMeal,
        );
        if (attempt.result !== "succeeded") {
          throw new Error(`通った試みでない: ${attempt.result}`);
        }
        expect(
          attempt.dishes.flatMap((dish) =>
            dish.ingredients.map(({ nutrientSource }) => nutrientSource),
          ),
        ).toEqual([{ type: "nutrition_label", labelBasisGrams: 30 }]);
      });
    });

    describe("① が、基準の g が書かれた表示で、同じ濃さ（30 g あたり 500 kcal）を返したとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedDishes: { dishes: [ramen({ basisGramsEstimated: false })] },
        });
      });

      test("① で確かめに通らない試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "invalid_response",
          failedStage: "identify_dishes",
        });
      });
    });

    describe("① が返した栄養成分表示のたんぱく質が、基準 50 g あたり 100 g（100 g あたり 200 g）のとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedDishes: {
            dishes: [
              {
                ...greenTea,
                ingredients: greenTea.ingredients.map((ingredient) => ({
                  ...ingredient,
                  nutritionLabel: {
                    basisGrams: 50,
                    basisGramsEstimated: false,
                    nutrients: { protein_g: 100 },
                  },
                })),
              },
            ],
          },
        });
      });

      test("通った試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "succeeded",
        });
      });
    });

    describe("① が返した栄養成分表示のたんぱく質が、基準 50 g あたり 100.5 g（100 g あたり 201 g）のとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedDishes: {
            dishes: [
              {
                ...greenTea,
                ingredients: greenTea.ingredients.map((ingredient) => ({
                  ...ingredient,
                  nutritionLabel: {
                    basisGrams: 50,
                    basisGramsEstimated: false,
                    nutrients: { protein_g: 100.5 },
                  },
                })),
              },
            ],
          },
        });
      });

      test("① で確かめに通らない試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "invalid_response",
          failedStage: "identify_dishes",
        });
      });
    });

    describe("① が返した栄養成分表示のカリウムが、基準 10 g あたり 5,000 mg のとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedDishes: {
            dishes: [
              {
                ...greenTea,
                ingredients: greenTea.ingredients.map((ingredient) => ({
                  ...ingredient,
                  nutritionLabel: {
                    basisGrams: 10,
                    basisGramsEstimated: false,
                    nutrients: { potassium_mg: 5000 },
                  },
                })),
              },
            ],
          },
        });
      });

      test("通った試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "succeeded",
        });
      });
    });

    describe("推定し直しで、① が料理を2つ返したとき", () => {
      let provider: EstimationProvider;
      let renamedDish: Pick<BegunEstimationAttempt, "photoIds" | "target" | "personalNotes">;
      beforeEach(() => {
        provider = mockEstimationProviderOk({ identifiedDishes: { dishes: [udon, bread] } });
        renamedDish = {
          photoIds: photographedMeal.photoIds,
          personalNotes: [],
          target: {
            type: "dish",
            dish: {
              name: "かけうどん",
              separatelyRecordedIngredients: [],
              correctedIngredients: [],
              correctedQuantity: undefined,
            },
          },
        };
      });

      test("① で確かめに通らない試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, renamedDish),
        ).toMatchObject({
          result: "invalid_response",
          failedStage: "identify_dishes",
        });
      });
    });

    describe("材料を足す推定で、① が材料を2つ返したとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedDishes: {
            dishes: [{ ...udon, ingredients: [...udon.ingredients, ...bread.ingredients] }],
          },
        });
      });

      test("① で確かめに通らない試みにすること", async () => {
        expect(
          await runEstimationAttempt(
            { archive, provider, searchShopItem },
            {
              photoIds: [],
              personalNotes: [],
              target: {
                type: "ingredient",
                ingredient: { dishName: "かけうどん", name: "ゆで卵", amount: undefined },
              },
            },
          ),
        ).toMatchObject({ result: "invalid_response", failedStage: "identify_dishes" });
      });
    });

    describe("② の答えの食品番号が、成分表の候補に無いとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          matchIngredients: ({ ingredients }) => ({
            ingredients: ingredients.map(() => ({
              source: "food_composition",
              foodNumber: "99999",
            })),
          }),
        });
      });

      test("② で確かめに通らない試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "invalid_response",
          failedStage: "match_ingredients",
        });
      });
    });

    describe("② の答えの数が、渡した材料の数より少ないとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({ matchIngredients: () => ({ ingredients: [] }) });
      });

      test("② で確かめに通らない試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "invalid_response",
          failedStage: "match_ingredients",
        });
      });
    });

    describe("② が推定した栄養の値が負のとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          matchIngredients: ({ ingredients }) => ({
            ingredients: ingredients.map(() => ({
              source: "estimated",
              nutrients: {
                energy_kcal: -1,
                protein_g: 0,
                fat_g: 0,
                carbohydrate_g: 0,
                fiber_g: 0,
                salt_equivalent_g: 0,
              },
            })),
          }),
        });
      });

      test("② で確かめに通らない試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "invalid_response",
          failedStage: "match_ingredients",
        });
      });
    });

    describe("② が推定したエネルギーが 100 g あたり 1,200 kcal のとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          matchIngredients: ({ ingredients }) => ({
            ingredients: ingredients.map(() => ({
              source: "estimated",
              nutrients: {
                energy_kcal: 1200,
                protein_g: 0,
                fat_g: 0,
                carbohydrate_g: 0,
                fiber_g: 0,
                salt_equivalent_g: 0,
              },
            })),
          }),
        });
      });

      test("通った試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "succeeded",
        });
      });
    });

    describe("② が推定したエネルギーが 100 g あたり 1,201 kcal のとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          matchIngredients: ({ ingredients }) => ({
            ingredients: ingredients.map(() => ({
              source: "estimated",
              nutrients: {
                energy_kcal: 1201,
                protein_g: 0,
                fat_g: 0,
                carbohydrate_g: 0,
                fiber_g: 0,
                salt_equivalent_g: 0,
              },
            })),
          }),
        });
      });

      test("② で確かめに通らない試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "invalid_response",
          failedStage: "match_ingredients",
        });
      });
    });

    describe("② が推定したたんぱく質が 100 g あたり 200 g のとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          matchIngredients: ({ ingredients }) => ({
            ingredients: ingredients.map(() => ({
              source: "estimated",
              nutrients: {
                energy_kcal: 0,
                protein_g: 200,
                fat_g: 0,
                carbohydrate_g: 0,
                fiber_g: 0,
                salt_equivalent_g: 0,
              },
            })),
          }),
        });
      });

      test("通った試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "succeeded",
        });
      });
    });

    describe("② が推定したたんぱく質が 100 g あたり 201 g のとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          matchIngredients: ({ ingredients }) => ({
            ingredients: ingredients.map(() => ({
              source: "estimated",
              nutrients: {
                energy_kcal: 0,
                protein_g: 201,
                fat_g: 0,
                carbohydrate_g: 0,
                fiber_g: 0,
                salt_equivalent_g: 0,
              },
            })),
          }),
        });
      });

      test("② で確かめに通らない試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "invalid_response",
          failedStage: "match_ingredients",
        });
      });
    });
  });

  describe("文章の食事の時刻", () => {
    describe("① が、送った時刻より前で 7 日以内の日時を返したとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedWrittenMeals: { meals: [{ eatenAt: "2026-10-09T19:00", dishes: [bread] }] },
        });
      });

      test("送ったタイムゾーンでのその日時にすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, writtenMeal),
        ).toMatchObject({
          result: "succeeded",
          writtenMeals: { eatenAt: new Date(Date.UTC(2026, 9, 9, 10, 0)) },
        });
      });
    });

    describe("① が、送った時刻のちょうど 7 日前の日時を返したとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedWrittenMeals: { meals: [{ eatenAt: "2026-10-03T08:30", dishes: [bread] }] },
        });
      });

      test("その日時にすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, writtenMeal),
        ).toMatchObject({
          result: "succeeded",
          writtenMeals: { eatenAt: new Date(saturdayMorningInTokyo - 7 * 86_400_000) },
        });
      });
    });

    describe("① が、送った時刻の 7 日前より 1 分前の日時を返したとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedWrittenMeals: { meals: [{ eatenAt: "2026-10-03T08:29", dishes: [bread] }] },
        });
      });

      test("送った時刻にすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, writtenMeal),
        ).toMatchObject({
          result: "succeeded",
          writtenMeals: { eatenAt: new Date(saturdayMorningInTokyo) },
        });
      });
    });

    describe("① が、送った時刻ちょうどの日時を返したとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedWrittenMeals: { meals: [{ eatenAt: "2026-10-10T08:30", dishes: [bread] }] },
        });
      });

      test("その日時にすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, writtenMeal),
        ).toMatchObject({
          result: "succeeded",
          writtenMeals: { eatenAt: new Date(saturdayMorningInTokyo) },
        });
      });
    });

    describe("① が、送った時刻より 1 分後の日時を返したとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedWrittenMeals: { meals: [{ eatenAt: "2026-10-10T08:31", dishes: [bread] }] },
        });
      });

      test("送った時刻にすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, writtenMeal),
        ).toMatchObject({
          result: "succeeded",
          writtenMeals: { eatenAt: new Date(saturdayMorningInTokyo) },
        });
      });
    });

    describe("① が返した食事の1つに、日付として無い日時があるとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedWrittenMeals: {
            meals: [
              { eatenAt: "2026-10-10T07:00", dishes: [bread] },
              { eatenAt: "2026-02-30T12:00", dishes: [udon] },
            ],
          },
        });
      });

      test("① で確かめに通らない試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, writtenMeal),
        ).toMatchObject({
          result: "invalid_response",
          failedStage: "identify_dishes",
        });
      });
    });
  });

  describe("文章の食事のまとめ方", () => {
    describe("① が、時刻の違う食事を2つ返したとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedWrittenMeals: {
            meals: [
              { eatenAt: "2026-10-09T19:00", dishes: [bread] },
              { eatenAt: "2026-10-10T07:00", dishes: [udon, greenTea] },
            ],
          },
        });
      });

      test("最初に返った食事を1つ目の食事にし、ほかを2つめ以降の食事にして、食事ごとに料理を分けること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, writtenMeal),
        ).toMatchObject({
          result: "succeeded",
          dishes: [{ name: "トースト" }],
          writtenMeals: {
            eatenAt: new Date(Date.UTC(2026, 9, 9, 10, 0)),
            laterMeals: [
              {
                eatenAt: new Date(Date.UTC(2026, 9, 9, 22, 0)),
                dishes: [
                  { name: "かけうどん", ingredients: [{ name: "うどん" }] },
                  { name: "緑茶", ingredients: [{ name: "緑茶" }] },
                ],
              },
            ],
          },
        });
      });
    });

    describe("① が範囲の外の日時の食事を2つ返し、どちらも送った時刻になるとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedWrittenMeals: {
            meals: [
              { eatenAt: "2026-10-10T12:00", dishes: [bread] },
              { eatenAt: "2026-10-10T19:00", dishes: [udon] },
            ],
          },
        });
      });

      test("同じ時刻の料理を、返った順に1つの食事にまとめること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, writtenMeal),
        ).toMatchObject({
          result: "succeeded",
          dishes: [{ name: "トースト" }, { name: "かけうどん" }],
          writtenMeals: { eatenAt: new Date(saturdayMorningInTokyo), laterMeals: [] },
        });
      });
    });

    describe("① が返した時刻の違う食事が 1 分だけ離れているとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedWrittenMeals: {
            meals: [
              { eatenAt: "2026-10-10T07:00", dishes: [bread] },
              { eatenAt: "2026-10-10T07:01", dishes: [udon] },
            ],
          },
        });
      });

      test("まとめずに、別の食事にすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, writtenMeal),
        ).toMatchObject({
          result: "succeeded",
          dishes: [{ name: "トースト" }],
          writtenMeals: {
            eatenAt: new Date(Date.UTC(2026, 9, 9, 22, 0)),
            laterMeals: [
              { eatenAt: new Date(Date.UTC(2026, 9, 9, 22, 1)), dishes: [{ name: "かけうどん" }] },
            ],
          },
        });
      });
    });

    describe("① が最初に返した食事に料理が無いとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedWrittenMeals: {
            meals: [
              { eatenAt: "2026-10-09T19:00", dishes: [] },
              { eatenAt: "2026-10-10T07:00", dishes: [udon] },
            ],
          },
        });
      });

      test("料理の無い食事を作らず、料理のある最初の食事を1つ目の食事にすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, writtenMeal),
        ).toMatchObject({
          result: "succeeded",
          dishes: [{ name: "かけうどん" }],
          writtenMeals: { eatenAt: new Date(Date.UTC(2026, 9, 9, 22, 0)), laterMeals: [] },
        });
      });
    });

    describe("① が食事を 0 件で返したとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({ identifiedWrittenMeals: { meals: [] } });
      });

      test("料理も文章の食事の時刻も無い、通った試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, writtenMeal),
        ).toMatchObject({
          result: "succeeded",
          dishes: [],
          writtenMeals: undefined,
        });
      });
    });
  });

  describe("文章の食事に、店の品が書かれているとき", () => {
    let writtenShopMeal: Pick<BegunEstimationAttempt, "photoIds" | "target" | "personalNotes">;
    let provider: ReturnType<typeof mockEstimationProviderOk>;
    beforeEach(() => {
      writtenShopMeal = {
        photoIds: [],
        personalNotes: [],
        target: {
          type: "written_meal",
          sentText: {
            body: "見本屋の見本丼と、家でうどん",
            sentAt: new Date(saturdayMorningInTokyo),
            timeZone: "Asia/Tokyo",
          },
        },
      };
      provider = mockEstimationProviderOk({
        identifiedWrittenMeals: {
          meals: [
            { eatenAt: "2026-10-10T08:00", dishes: [bowlOfShop] },
            { eatenAt: "2026-10-10T08:20", dishes: [udon, bowlOfShop] },
          ],
        },
      });
    });

    describe("店の品の公表値が引けたとき", () => {
      beforeEach(() => {
        searchShopItem = mockSearchShopItemOk();
      });

      test("店の品だけを公表値の料理にし、食事の分け方と料理の順を変えないこと", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, writtenShopMeal),
        ).toMatchObject({
          result: "succeeded",
          dishes: [{ name: "見本丼 並盛（見本屋）" }],
          writtenMeals: {
            laterMeals: [{ dishes: [{ name: "かけうどん" }, { name: "見本丼 並盛（見本屋）" }] }],
          },
        });
      });

      test("② には、店の品でない料理の材料だけを渡すこと", async () => {
        await runEstimationAttempt({ archive, provider, searchShopItem }, writtenShopMeal);

        expect(
          provider.matchIngredients.mock.calls.map(([{ ingredients }]) =>
            ingredients.map(({ name }) => name),
          ),
        ).toEqual([["うどん"]]);
      });
    });

    describe("店の品の公表値が引けなかったとき", () => {
      beforeEach(() => {
        searchShopItem = mockSearchShopItemError();
      });

      test("どの料理も、① の答えから今までどおり推定すること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, writtenShopMeal),
        ).toMatchObject({
          result: "succeeded",
          dishes: [{ name: "見本丼", ingredients: [{ name: "ご飯" }] }],
          writtenMeals: { laterMeals: [{ dishes: [{ name: "かけうどん" }, { name: "見本丼" }] }] },
        });
      });
    });

    describe("どの料理も公表値が引けたとき", () => {
      beforeEach(() => {
        searchShopItem = mockSearchShopItemOk();
        provider = mockEstimationProviderOk({
          identifiedWrittenMeals: {
            meals: [{ eatenAt: "2026-10-10T08:00", dishes: [bowlOfShop] }],
          },
        });
      });

      test("② を呼ばずに、通った試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, writtenShopMeal),
        ).toMatchObject({
          result: "succeeded",
          dishes: [{ name: "見本丼 並盛（見本屋）" }],
          usage: { matchIngredients: undefined },
        });
        expect(provider.matchIngredients).not.toHaveBeenCalled();
      });
    });
  });

  describe("写真に店の名前を書いた文を添えた食事のとき", () => {
    let captionedMeal: Pick<BegunEstimationAttempt, "photoIds" | "target" | "personalNotes">;
    let provider: ReturnType<typeof mockEstimationProviderOk>;
    beforeEach(() => {
      captionedMeal = {
        photoIds: [generateRecordId()],
        personalNotes: [],
        target: {
          type: "meal",
          caption: { body: "見本屋の見本丼セット", isForOneMeal: true, split: undefined },
        },
      };
      provider = mockEstimationProviderOk({
        identifiedDishes: {
          dishes: [
            bread,
            { ...bowlOfShop, name: "見本丼", shopItem: setOfShop },
            { ...udon, includedInShopItem: setOfShop.item },
          ],
        },
      });
    });

    describe("公表値が引けたとき", () => {
      beforeEach(() => {
        searchShopItem = mockSearchShopItemOk();
      });

      test("公表値に含まれるセットの料理を除き、ほかの料理は推定すること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, captionedMeal),
        ).toMatchObject({
          result: "succeeded",
          dishes: [{ name: "トースト" }, { name: "見本丼 並盛（見本屋）" }],
        });
      });
    });

    describe("セットの公表値だけが引けなかったとき", () => {
      beforeEach(() => {
        searchShopItem = async ({ item }) =>
          item === "見本丼セット"
            ? { type: "unavailable" }
            : { type: "found", found: createFoundShopItems() };
        provider = mockEstimationProviderOk({
          identifiedDishes: {
            dishes: [
              { ...bread, shopItem: setOfShop },
              { ...udon, includedInShopItem: setOfShop.item },
              bowlOfShop,
            ],
          },
        });
      });

      test("ほかの品が引けても、セットの料理を分けて推定すること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, captionedMeal),
        ).toMatchObject({
          dishes: [{ name: "トースト" }, { name: "かけうどん" }, { name: "見本丼 並盛（見本屋）" }],
        });
      });
    });

    test("公表値が引けなければ、セットの料理も分けて推定すること", async () => {
      expect(
        await runEstimationAttempt({ archive, provider, searchShopItem }, captionedMeal),
      ).toMatchObject({
        result: "succeeded",
        dishes: [{ name: "トースト" }, { name: "見本丼" }, { name: "かけうどん" }],
      });
    });

    test("店の品の名前を選ばせたら、その使用量を分けて返すこと", async () => {
      searchShopItem = async () => ({ type: "not_on_menu", menuItemNames: ["特製見本丼"] });

      expect(
        await runEstimationAttempt({ archive, provider, searchShopItem }, captionedMeal),
      ).toMatchObject({
        result: "succeeded",
        usage: { matchShopItems: { type: "uncached", inputTokens: 900, outputTokens: 20 } },
      });
    });
  });

  describe("料理の名前が店の品に直され、量も直してあるとき", () => {
    let provider: EstimationProvider;
    beforeEach(() => {
      searchShopItem = mockSearchShopItemOk();
      provider = mockEstimationProviderOk({ identifiedDishes: { dishes: [bowlOfShop] } });
    });

    const reestimate = (
      correctedQuantity: { value: number; unit: string } | undefined,
      correctedIngredients: { name: string; quantity: number; unit: string }[] = [],
    ) =>
      runEstimationAttempt(
        { archive, provider, searchShopItem },
        {
          photoIds: [],
          personalNotes: [],
          target: {
            type: "dish",
            dish: {
              name: "見本丼 並盛（見本屋）",
              separatelyRecordedIngredients: [],
              correctedIngredients,
              correctedQuantity,
            },
          },
        },
      );

    test("食数で直してあれば、名前に書かれた店の言葉で引き、その食数を量にすること", async () => {
      expect(await reestimate({ value: 0.5, unit: "食" })).toMatchObject({
        result: "succeeded",
        dishes: [{ quantity: 0.5, ingredients: [{ nutrientSource: { type: "shop_published" } }] }],
      });
    });

    test("人前で直してあれば、店の値を使わず推定すること", async () => {
      expect(await reestimate({ value: 0.5, unit: "人前" })).toMatchObject({
        result: "succeeded",
        dishes: [{ ingredients: bowlOfShop.ingredients.map(({ name }) => ({ name })) }],
      });
      expect(searchShopItem).not.toHaveBeenCalled();
    });

    test("杯で直してあれば、店の値を使わず推定すること", async () => {
      expect(await reestimate({ value: 0.5, unit: "杯" })).toMatchObject({
        result: "succeeded",
        dishes: [{ ingredients: bowlOfShop.ingredients.map(({ name }) => ({ name })) }],
      });
      expect(searchShopItem).not.toHaveBeenCalled();
    });

    test("材料の量だけをグラムで直してあれば、店の値を使わず推定すること", async () => {
      expect(
        await reestimate(undefined, [{ name: "ごはん", quantity: 125, unit: "g" }]),
      ).toMatchObject({
        result: "succeeded",
        dishes: [{ ingredients: bowlOfShop.ingredients.map(({ name }) => ({ name })) }],
      });
      expect(searchShopItem).not.toHaveBeenCalled();
    });
  });

  describe("① と ② の使用量の分け方", () => {
    describe("① も ② も通ったとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifyDishesUsage: { type: "uncached", inputTokens: 1500, outputTokens: 400 },
          matchIngredientsUsage: { type: "uncached", inputTokens: 800, outputTokens: 200 },
        });
      });

      test("① と ② の使用量を、呼び出しごとに分けて返すこと", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "succeeded",
          usage: {
            identifyDishes: { type: "uncached", inputTokens: 1500, outputTokens: 400 },
            matchIngredients: { type: "uncached", inputTokens: 800, outputTokens: 200 },
          },
        });
      });
    });

    describe("どの材料にも栄養成分表示があるとき", () => {
      let provider: ReturnType<typeof mockEstimationProviderOk>;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedDishes: { dishes: [greenTea] },
          identifyDishesUsage: { type: "uncached", inputTokens: 1500, outputTokens: 400 },
        });
      });

      test("② を呼ばず、② の使用量を持たないこと", async () => {
        expect({
          outcome: await runEstimationAttempt(
            { archive, provider, searchShopItem },
            photographedMeal,
          ),
          matchIngredientsCalls: provider.matchIngredients.mock.calls.length,
        }).toMatchObject({
          outcome: {
            result: "succeeded",
            usage: {
              identifyDishes: { type: "uncached", inputTokens: 1500, outputTokens: 400 },
              matchIngredients: undefined,
            },
          },
          matchIngredientsCalls: 0,
        });
      });
    });

    describe("① で提供元がエラーを返したとき", () => {
      let provider: EstimationProvider;
      let providerError: Error;
      beforeEach(() => {
        providerError = new Error("overloaded");
        provider = mockEstimationProviderError(
          new LlmCallError({ errorType: "overloaded_error", cause: providerError }),
        );
      });

      test("どちらの使用量も持たず、① で落ちた提供元のエラーの試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toEqual({
          result: "provider_error",
          failedStage: "identify_dishes",
          usage: { identifyDishes: undefined, matchIngredients: undefined },
          errorType: "overloaded_error",
          providerError,
        });
      });
    });

    describe("① の応答を提供元が読めなかったとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderError(
          new LlmCallInvalidResponseError({
            usage: { type: "uncached", inputTokens: 1200, outputTokens: 4096 },
          }),
        );
      });

      test("読めなかった応答が使ったトークンを、① の使用量にすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toEqual({
          result: "invalid_response",
          failedStage: "identify_dishes",
          usage: {
            identifyDishes: { type: "uncached", inputTokens: 1200, outputTokens: 4096 },
            matchIngredients: undefined,
          },
        });
      });
    });

    describe("① の答えが確かめに通らないとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          identifiedDishes: { dishes: [{ ...udon, quantity: 0 }] },
          identifyDishesUsage: { type: "uncached", inputTokens: 1500, outputTokens: 400 },
        });
      });

      test("① の使用量だけを持つこと", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toEqual({
          result: "invalid_response",
          failedStage: "identify_dishes",
          usage: {
            identifyDishes: { type: "uncached", inputTokens: 1500, outputTokens: 400 },
            matchIngredients: undefined,
          },
        });
      });
    });

    describe("① は通り、② で提供元がエラーを返したとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderError(new LlmCallError({ errorType: "api_error" }), {
          failingCall: "match_ingredients",
        });
      });

      test("① の使用量だけを持ち、② で落ちた試みにすること", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toMatchObject({
          result: "provider_error",
          failedStage: "match_ingredients",
          usage: {
            identifyDishes: { type: "uncached", inputTokens: 1500, outputTokens: 400 },
            matchIngredients: undefined,
          },
        });
      });
    });

    describe("① は通り、② の応答を提供元が読めなかったとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderError(
          new LlmCallInvalidResponseError({
            usage: { type: "uncached", inputTokens: 900, outputTokens: 4096 },
          }),
          { failingCall: "match_ingredients" },
        );
      });

      test("① の使用量と、読めなかった応答が使ったトークンを ② の使用量にして持つこと", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toEqual({
          result: "invalid_response",
          failedStage: "match_ingredients",
          usage: {
            identifyDishes: { type: "uncached", inputTokens: 1500, outputTokens: 400 },
            matchIngredients: { type: "uncached", inputTokens: 900, outputTokens: 4096 },
          },
        });
      });
    });

    describe("② の答えが確かめに通らないとき", () => {
      let provider: EstimationProvider;
      beforeEach(() => {
        provider = mockEstimationProviderOk({
          matchIngredients: () => ({ ingredients: [] }),
          identifyDishesUsage: { type: "uncached", inputTokens: 1500, outputTokens: 400 },
          matchIngredientsUsage: { type: "uncached", inputTokens: 800, outputTokens: 200 },
        });
      });

      test("① と ② の使用量を持つこと", async () => {
        expect(
          await runEstimationAttempt({ archive, provider, searchShopItem }, photographedMeal),
        ).toEqual({
          result: "invalid_response",
          failedStage: "match_ingredients",
          usage: {
            identifyDishes: { type: "uncached", inputTokens: 1500, outputTokens: 400 },
            matchIngredients: { type: "uncached", inputTokens: 800, outputTokens: 200 },
          },
        });
      });
    });
  });
});
