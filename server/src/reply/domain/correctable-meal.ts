import type { RecordId } from "../../domain/record-id";
import type { RecentMealDay } from "../../meal/domain/select-recent-meals";

export type CorrectableMeal = {
  mealId: RecordId;
  day: RecentMealDay;
  eatenAt: string;
  removal: MealRemoval;
  dishes: readonly CorrectableDish[];
  dishVersions: readonly { dishId: RecordId; version: number }[];
};

export type MealRemoval = "immediate" | "after_confirmation" | "confirmed" | "on_meal_screen";

export type CorrectableDish = {
  number: number;
  dishId: RecordId;
  name: string;
  quantity: CorrectableQuantity;
  isShopPublished: boolean;
  ingredients: readonly CorrectableIngredient[];
};

export type CorrectableIngredient = {
  number: number;
  ingredientId: RecordId;
  name: string;
  quantity: CorrectableQuantity;
};

export type CorrectableQuantity = { value: number; unit: string; gramsPerUnit: number };
