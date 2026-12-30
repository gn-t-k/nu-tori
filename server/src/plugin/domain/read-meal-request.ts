import type { NutrientName } from "../../domain/food-composition/nutrient-name";
import type { MainNutrientName } from "../../estimation/domain/estimation-provider";

export type ReadMealRequest = {
  clientId: string;
  requestId: string;
  // 使う人の現地の日時（「2026-12-30T08:15」の形）。省いたら今
  eatenAt: string | undefined;
  dishes: readonly ReadDishRequest[];
};

export type ReadDishRequest = {
  name: string;
  quantity: number;
  unit: string;
  ingredients: readonly ReadIngredientRequest[];
};

export type ReadIngredientRequest = {
  name: string;
  grams: number;
  source: ReadNutrientSourceRequest;
};

export type ReadNutrientSourceRequest =
  | { type: "food_composition"; foodNumber: string }
  | {
      type: "nutrition_label";
      basisGrams: number;
      nutrients: Readonly<Partial<Record<NutrientName, number>>>;
    }
  | { type: "estimated"; nutrientsPer100Grams: Readonly<Record<MainNutrientName, number>> };
