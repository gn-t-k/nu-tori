import { generateRecordId } from "../../../domain/record-id";

export const estimateDishIngredientWrite = (
  dishId: string,
  { name = "ゆで卵", amount }: { name?: string; amount?: string } = {},
): {
  id: string;
  type: "estimate_dish_ingredient";
  dishId: string;
  name: string;
  amount?: string;
} => ({
  id: generateRecordId(),
  type: "estimate_dish_ingredient",
  dishId,
  name,
  ...(amount === undefined ? {} : { amount }),
});
