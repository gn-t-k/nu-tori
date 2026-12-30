import type { NutrientName } from "../../../domain/food-composition/nutrient-name";

export const summarizedNutrientNames = [
  "fiber_g",
  "salt_equivalent_g",
  "cholesterol_mg",
  "potassium_mg",
  "calcium_mg",
  "magnesium_mg",
  "phosphorus_mg",
  "iron_mg",
  "zinc_mg",
  "copper_mg",
  "manganese_mg",
  "iodine_ug",
  "selenium_ug",
  "chromium_ug",
  "molybdenum_ug",
  "vitamin_a_ug",
  "vitamin_d_ug",
  "vitamin_e_mg",
  "vitamin_k_ug",
  "vitamin_b1_mg",
  "vitamin_b2_mg",
  "niacin_mg",
  "vitamin_b6_mg",
  "vitamin_b12_ug",
  "folate_ug",
  "pantothenic_acid_mg",
  "biotin_ug",
  "vitamin_c_mg",
] as const satisfies readonly NutrientName[];

export type SummarizedNutrientName = (typeof summarizedNutrientNames)[number];
