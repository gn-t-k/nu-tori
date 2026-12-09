import { generateRecordId, type RecordId } from "../../domain/record-id";
import type { DishStore } from "../../dish/domain/dish-store";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import type { IngredientStore } from "../../ingredient/domain/ingredient-store";
import type { EstimatedDish } from "./estimated-dish";

// #332 の「推定し直しの当て方（書く順）」で料理に当てる
export const applyDishEstimation = (
  stores: {
    dish: DishStore;
    ingredient: IngredientStore;
  },
  addChange: (change: RecordChangeTarget<"dish" | "ingredient">) => void,
  {
    dishId,
    estimationId,
    estimated,
  }: {
    dishId: RecordId;
    estimationId: string;
    estimated: EstimatedDish | undefined;
  },
): void => {
  const dish = stores.dish.find(dishId);
  if (dish === undefined) {
    throw new Error(`推定し直しの予定につながっている料理が無い: ${dishId}`);
  }
  const previousIngredientIds = stores.ingredient.findCurrentIdsOfDish(dishId);
  stores.dish.insertEstimationApplication({
    dishId,
    estimationId,
    estimatedQuantity:
      estimated === undefined || dish.quantity?.source === "corrected"
        ? undefined
        : { quantity: estimated.quantity, unit: estimated.unit },
  });
  const ingredients = (estimated?.ingredients ?? []).map((ingredient, positionInDish) => ({
    ...ingredient,
    id: generateRecordId(),
    dishId,
    estimationId,
    positionInDish,
  }));
  for (const ingredient of ingredients) {
    stores.ingredient.insert(ingredient);
  }
  addChange({ recordType: "dish", recordId: dishId });
  for (const { id } of ingredients) {
    addChange({ recordType: "ingredient", recordId: id });
  }
  for (const recordId of previousIngredientIds) {
    addChange({ recordType: "ingredient", recordId });
  }
};
