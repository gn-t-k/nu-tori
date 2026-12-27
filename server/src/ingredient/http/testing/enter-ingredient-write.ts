import { generateRecordId } from "../../../domain/record-id";

type EnterIngredientWrite = {
  id: string;
  type: "enter_ingredient";
  ingredientId: string;
  dishId: string;
  name: string;
  quantity: number;
  unit: string;
  nutrients: Record<string, number>;
  positionInDish: number;
  replacedIngredientIds: readonly string[];
};

export const enterIngredientWrite = (
  dishId: string,
  fields: Partial<Omit<EnterIngredientWrite, "type" | "dishId">> = {},
): EnterIngredientWrite => ({
  id: generateRecordId(),
  type: "enter_ingredient",
  ingredientId: generateRecordId(),
  dishId,
  name: "ドレッシング",
  quantity: 15,
  unit: "g",
  nutrients: { energy_kcal: 60 },
  positionInDish: 2,
  replacedIngredientIds: [],
  ...fields,
});
