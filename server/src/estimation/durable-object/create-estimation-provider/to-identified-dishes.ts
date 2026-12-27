import type { z } from "zod";
import type { IdentifiedDishes } from "../../domain/estimation-provider";
import type { identifiedDishSchema } from "./identified-dish-schema";

export const toIdentifiedDishes = (output: {
  dishes: readonly z.output<typeof identifiedDishSchema>[];
}): IdentifiedDishes => ({
  dishes: output.dishes.map(({ name, quantity, unit, ingredients }) => ({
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
  })),
});
