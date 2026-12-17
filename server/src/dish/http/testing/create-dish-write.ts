import { generateRecordId } from "../../../domain/record-id";

type CreateDishWrite = {
  id: string;
  type: "create_dish";
  dishId: string;
  mealId: string;
  name: string;
  positionInMeal: number;
};

export const createDishWrite = (
  mealId: string,
  fields: Partial<Pick<CreateDishWrite, "dishId" | "name" | "positionInMeal">> = {},
  overrides: { id?: string } = {},
): CreateDishWrite => ({
  id: overrides.id ?? generateRecordId(),
  type: "create_dish",
  dishId: fields.dishId ?? generateRecordId(),
  mealId,
  name: fields.name ?? "味噌汁",
  positionInMeal: fields.positionInMeal ?? 2,
});
