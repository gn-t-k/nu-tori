import type { RecordId } from "../../domain/record-id";
import type { RecentMealDay } from "../../meal/domain/select-recent-meals";

export type CorrectableMeal = {
  mealId: RecordId;
  day: RecentMealDay;
  eatenAt: string;
  dishes: readonly CorrectableDish[];
};

export type CorrectableDish = {
  number: number;
  dishId: RecordId;
  version: number;
  name: string;
  quantity: CorrectableQuantity | undefined;
  ingredients: readonly CorrectableIngredient[];
};

export type CorrectableIngredient = {
  number: number;
  ingredientId: RecordId;
  name: string;
  quantity: CorrectableQuantity;
};

export type CorrectableQuantity = { value: number; unit: string };
