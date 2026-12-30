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
  addedByUser: boolean;
  nutrientSource: IngredientNutrientSource;
  nutrients: Readonly<Partial<Record<NutrientName, number>>>;
};

export type NewIngredient = Omit<Ingredient, "quantitySource" | "addedByUser"> & {
  estimationId: string;
};

// いつもの料理から写した材料。値は元の今の値で、推定との組を持たない（#1254）
export type CopiedIngredient = Omit<Ingredient, "addedByUser"> & { sourceIngredientId: RecordId };

// 相手の AI が読み取って渡した材料。推定との組を持たない
export type ReadIngredient = Omit<Ingredient, "quantitySource" | "addedByUser">;

export type AddedIngredient = Omit<Ingredient, "addedByUser">;

// 記録したときの写し。店があとで表を直しても変えない
export type ShopPublication = {
  shop: string;
  item: string;
  section: string | undefined;
  size: string | undefined;
  url: string;
  checkedAt: Date;
  valuesChangedAt: Date;
};

export type IngredientNutrientSource =
  | { type: "nutrition_label"; labelBasisGrams: number }
  | { type: "entered"; basisGrams: number }
  | { type: "shop_published"; publication: ShopPublication }
  | { type: "food_composition"; foodNumber: string }
  | { type: "estimated" };
