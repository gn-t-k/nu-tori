import type { RecordId } from "../../domain/record-id";
import type { DishStore } from "../../dish/domain/dish-store";
import type { Ingredient } from "../../ingredient/domain/ingredient";
import type { IngredientStore } from "../../ingredient/domain/ingredient-store";
import type { DishToReestimate } from "./estimation-provider";

export const computeDishToReestimate = (
  stores: { dish: DishStore; ingredient: IngredientStore },
  dishId: RecordId,
): DishToReestimate => {
  const dish = stores.dish.find(dishId);
  if (dish === undefined) {
    throw new Error(`推定し直しの予定につながっている料理が無い: ${dishId}`);
  }
  const ingredients = stores.ingredient
    .findCurrentIdsOfDish(dishId)
    .map((id) => stores.ingredient.find(id))
    .filter((ingredient) => ingredient !== undefined)
    .toSorted((a, b) => a.positionInDish - b.positionInDish || a.id.localeCompare(b.id));
  const publishedIngredient = ingredients.find(
    ({ nutrientSource }) => nutrientSource.type === "shop_published",
  );
  return {
    name: dish.name,
    separatelyRecordedIngredients: ingredients
      .filter(({ addedByUser }) => addedByUser)
      .map(toNamedAmount),
    correctedIngredients: ingredients
      .filter(({ addedByUser, quantitySource }) => !addedByUser && quantitySource === "corrected")
      .map(toNamedAmount),
    correctedQuantity:
      publishedIngredient !== undefined
        ? { value: publishedIngredient.quantity, unit: publishedIngredient.unit }
        : dish.quantity?.source === "corrected"
          ? { value: dish.quantity.value, unit: dish.quantity.unit }
          : undefined,
  };
};

const toNamedAmount = ({
  name,
  quantity,
  unit,
}: Ingredient): Pick<Ingredient, "name" | "quantity" | "unit"> => ({ name, quantity, unit });
