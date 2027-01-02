import type { z } from "zod";
import type { IdentifiedDishes } from "../../domain/estimation-provider";
import type { SettledShopDish } from "./settle-photographed-shop-items";
import type { identifiedDishSchema, identifiedShopDishSchema } from "./identified-dish-schema";

export const toIdentifiedDishes = (output: {
  dishes: readonly (
    | z.output<typeof identifiedDishSchema>
    | z.output<typeof identifiedShopDishSchema>
    | SettledShopDish
  )[];
}): IdentifiedDishes => ({
  dishes: output.dishes.map(({ name, quantity, unit, ingredients, ...dish }) => ({
    name,
    quantity,
    unit,
    ingredients: ingredients.map(({ nutritionLabel, ...ingredient }) => ({
      ...ingredient,
      nutritionLabel:
        nutritionLabel === null
          ? undefined
          : {
              basisGrams: nutritionLabel.basisGrams,
              basisGramsEstimated: nutritionLabel.basisGramsEstimated,
              nutrients: Object.fromEntries(
                nutritionLabel.nutrients.map(({ nutrient, amount }) => [nutrient, amount]),
              ),
            },
    })),
    ...("includedInShopItem" in dish ? { includedInShopItem: dish.includedInShopItem } : {}),
    ...("shopItem" in dish && dish.shopItem !== null
      ? { shopItem: { ...dish.shopItem, size: dish.shopItem.size ?? undefined } }
      : {}),
  })),
});
