import { z } from "zod";
import nutrients from "../../../../../shared/nutrients.json";

const nutrientNames = Object.keys(nutrients);

export const identifiedDishSchema = z.object({
  name: z.string(),
  quantity: z.number(),
  unit: z.string(),
  ingredients: z.array(
    z.object({
      name: z.string(),
      quantity: z.number(),
      unit: z.string(),
      edibleGrams: z.number(),
      foodCompositionQuery: z.string(),
      nutritionLabel: z
        .object({
          basisGrams: z.number(),
          basisGramsEstimated: z.boolean(),
          // 栄養の名前をキーにした表は構造化出力で書けないので、名前と値の組の並びにする
          nutrients: z.array(z.object({ nutrient: z.enum(nutrientNames), amount: z.number() })),
        })
        .nullable(),
    }),
  ),
});

export const identifiedShopDishSchema = identifiedDishSchema.extend({
  shopItem: z
    .object({
      shop: z.string(),
      item: z.string(),
      size: z.string().nullable(),
      servings: z.number(),
    })
    .nullable(),
});

export const photographedShopDishSchema = identifiedShopDishSchema.extend({
  isPartlyLeft: z.boolean(),
  shopSetName: z.string().nullable(),
});
