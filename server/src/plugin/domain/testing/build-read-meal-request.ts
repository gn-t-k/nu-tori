import type { ReadMealRequest } from "../read-meal-request";

export const buildReadMealRequest = (
  overrides: Partial<ReadMealRequest> = {},
): ReadMealRequest => ({
  clientId: "client-1",
  requestId: "request-1",
  eatenAt: undefined,
  dishes: [
    {
      name: "鮭おにぎり",
      quantity: 2,
      unit: "個",
      ingredients: [
        { name: "ご飯", grams: 200, source: { type: "food_composition", foodNumber: "01088" } },
        {
          name: "鮭フレーク",
          grams: 20,
          source: {
            type: "nutrition_label",
            basisGrams: 10,
            nutrients: { energy_kcal: 20, protein_g: 2, fat_g: 1, carbohydrate_g: 0.5 },
          },
        },
      ],
    },
    {
      name: "味噌汁",
      quantity: 1,
      unit: "杯",
      ingredients: [
        {
          name: "味噌汁",
          grams: 150,
          source: {
            type: "estimated",
            nutrientsPer100Grams: {
              energy_kcal: 20,
              protein_g: 1,
              fat_g: 1,
              carbohydrate_g: 2,
              fiber_g: 0.5,
              salt_equivalent_g: 0.8,
            },
          },
        },
      ],
    },
  ],
  ...overrides,
});
