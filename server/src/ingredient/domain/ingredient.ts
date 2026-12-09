import type { RecordId } from "../../domain/record-id";
import type { NutrientName } from "../../domain/food-composition/nutrient-name";
import type { QuantitySource } from "../../domain/quantity-source";

export type Ingredient = {
  id: RecordId;
  dishId: RecordId;
  estimationId: string;
  name: string;
  quantity: number;
  quantitySource: QuantitySource;
  unit: string;
  edibleGramsPerUnit: number;
  positionInDish: number;
  nutrientSource: IngredientNutrientSource;
  // 基準は、成分表と AI の推定が可食部 100 g、栄養成分表示が表示の単位
  nutrients: Readonly<Partial<Record<NutrientName, number>>>;
};

export type NewIngredient = Omit<Ingredient, "quantitySource">;

export type IngredientNutrientSource =
  | { type: "nutrition_label"; labelBasisGrams: number }
  | { type: "food_composition"; foodNumber: string }
  | { type: "estimated" };
