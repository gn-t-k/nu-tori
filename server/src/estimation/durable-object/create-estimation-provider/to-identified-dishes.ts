import type { z } from "zod";
import type { IdentifiedDishes } from "../../domain/estimation-provider";
import type {
  identifiedDishSchema,
  identifiedShopDishSchema,
  photographedShopDishSchema,
} from "./identified-dish-schema";

export const toIdentifiedDishes = (output: {
  dishes: readonly (
    | z.output<typeof identifiedDishSchema>
    | z.output<typeof identifiedShopDishSchema>
    | z.output<typeof photographedShopDishSchema>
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
    ...("isPartOfShopSet" in dish ? { isPartOfShopSet: dish.isPartOfShopSet } : {}),
    ...("shopItem" in dish &&
    dish.shopItem !== null &&
    !("isPartlyLeft" in dish && dish.isPartlyLeft)
      ? { shopItem: { ...dish.shopItem, size: dish.shopItem.size ?? undefined } }
      : {}),
  })),
});
