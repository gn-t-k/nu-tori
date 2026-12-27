import type { NutrientName } from "../../domain/food-composition/nutrient-name";

export const dishScreenSupplementaryNutrientNames = [
  "fiber_g",
  "salt_equivalent_g",
  "calcium_mg",
  "iron_mg",
  "potassium_mg",
  "magnesium_mg",
  "vitamin_a_ug",
  "vitamin_b1_mg",
  "vitamin_b2_mg",
  "vitamin_c_mg",
  "vitamin_d_ug",
] as const satisfies readonly NutrientName[];
