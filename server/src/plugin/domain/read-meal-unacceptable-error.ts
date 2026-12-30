import { ErrorFactory } from "@praha/error-factory";
import type { RecordedAtProblem } from "./resolve-recorded-at";

export class ReadMealUnacceptableError extends ErrorFactory({
  name: "ReadMealUnacceptableError",
  message: "読み取り済みの食事に、受け付けられない値がある",
  fields: ErrorFactory.fields<{ problems: readonly ReadMealProblem[] }>(),
}) {}

export type ReadMealProblem =
  | { type: "eaten_at_unacceptable"; problem: RecordedAtProblem }
  | { type: "dish_count_out_of_range" }
  | (ReadDishProblem & { dishIndex: number; dishName: string });

export type ReadDishProblem =
  | {
      type:
        | "dish_name_out_of_range"
        | "dish_quantity_out_of_range"
        | "dish_unit_out_of_range"
        | "ingredient_count_out_of_range";
    }
  | (ReadIngredientProblem & { ingredientIndex: number; ingredientName: string });

export type ReadIngredientProblem =
  | {
      type:
        | "ingredient_name_out_of_range"
        | "ingredient_grams_out_of_range"
        | "label_basis_grams_out_of_range"
        | "nutrients_missing";
    }
  | { type: "food_number_not_found"; foodNumber: string }
  | { type: "nutrients_impossible"; nutrients: readonly string[] };
