import type { RecordId } from "../../domain/record-id";
import type { IngredientAddition } from "./ingredient-addition";

export type EstimationTarget =
  | { type: "meal"; mealId: RecordId }
  | {
      type: "dish";
      dishId: RecordId;
      mealId: RecordId;
      addition?: IngredientAddition | undefined;
    };
