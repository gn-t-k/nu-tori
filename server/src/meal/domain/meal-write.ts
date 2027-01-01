import type { RecordId } from "../../domain/record-id";
import type { SentText } from "../../sent-text/domain/sent-text";
import type { DishWithQuantity } from "../../dish/domain/dish";
import type { InitialIngredient } from "../../ingredient/domain/ingredient";
import type { Meal } from "./meal";

export type MealWrite = { id: RecordId } & (
  | {
      type: "create_meal";
      meal: Omit<Meal, "entryMethod" | "sentTextId"> & { entryMethod: string };
      sentText: Pick<SentText, "id" | "body"> | undefined;
      showsPhotoConversations: boolean;
    }
  | {
      type: "create_usual_dish_meal";
      meal: Omit<Meal, "entryMethod" | "sentTextId" | "photoIds">;
      dishes: readonly UsualDishCopyRequest[];
    }
  | {
      type: "create_read_meal";
      meal: Omit<Meal, "entryMethod" | "sentTextId" | "photoIds">;
      dishes: readonly PluginDishContents[];
    }
  | { type: "delete_meal"; mealId: RecordId }
  | { type: "update_meal"; mealId: RecordId; eatenAt: Date }
  | { type: "retry_meal_estimation"; mealId: RecordId }
);

// 端末からは届かない。名前・量・栄養は、書き込みを組む前に確かめてある（src/plugin/domain/）
export type PluginDishContents = {
  dish: DishWithQuantity;
  ingredients: readonly InitialIngredient[];
};

// 写す中身は端末が送らず、サーバーが元の今の値から写す。端末が送るのは元の ID と写しに振った ID の対だけ（#1254）
export type UsualDishCopyRequest = {
  dishId: RecordId;
  sourceDishId: RecordId;
  ingredients: readonly { ingredientId: RecordId; sourceIngredientId: RecordId }[];
};

export const mealWriteTypes: readonly string[] = Object.keys({
  create_meal: true,
  create_usual_dish_meal: true,
  create_read_meal: true,
  delete_meal: true,
  update_meal: true,
  retry_meal_estimation: true,
} satisfies Record<MealWrite["type"], true>);
