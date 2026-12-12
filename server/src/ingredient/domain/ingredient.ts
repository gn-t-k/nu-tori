import type { RecordId } from "../../domain/record-id";
import type { NutrientName } from "../../domain/food-composition/nutrient-name";
import type { QuantitySource } from "../../domain/quantity-source";

export type Ingredient = {
  id: RecordId;
  dishId: RecordId;
  name: string;
  quantity: number;
  quantitySource: QuantitySource;
  unit: string;
  edibleGramsPerUnit: number;
  positionInDish: number;
  nutrientSource: IngredientNutrientSource;
  nutrients: Readonly<Partial<Record<NutrientName, number>>>;
};

export type NewIngredient = Omit<Ingredient, "quantitySource"> & { estimationId: string };

// いつもの料理から写した材料。値は元の今の値で、推定との組を持たない（#1254）
export type CopiedIngredient = Ingredient & { sourceIngredientId: RecordId };

export type IngredientNutrientSource =
  | { type: "nutrition_label"; labelBasisGrams: number }
  | { type: "food_composition"; foodNumber: string }
  | { type: "estimated" };
