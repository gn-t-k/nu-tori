import type { RecordId } from "../../domain/record-id";
import type { QuantitySource } from "../../domain/quantity-source";

export type Dish = {
  id: RecordId;
  mealId: RecordId;
  name: string;
  quantity: DishQuantity | undefined;
  positionInMeal: number;
  version: number;
};

export type DishQuantity = {
  value: number;
  unit: string;
  source: QuantitySource;
};

export type NewDish = Pick<Dish, "id" | "mealId" | "name" | "positionInMeal">;

// 相手の AI が読み取って渡した料理。推定との組を持たない
export type ReadDish = NewDish & { quantity: Pick<DishQuantity, "value" | "unit"> };

export type DishEstimationApplication = {
  dishId: RecordId;
  estimationId: string;
  estimatedQuantity: { quantity: number; unit: string } | undefined;
};

// いつもの料理から写した料理。名前と量は元の今の値（#1254）
export type DishCopy = NewDish & { sourceDishId: RecordId; quantity: DishQuantity | undefined };
