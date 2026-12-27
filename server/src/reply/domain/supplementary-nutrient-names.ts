import type { NutrientName } from "../../domain/food-composition/nutrient-name";

// 料理の画面に出る栄養から、主な4つ（MainNutrients）を除いたもの。画面で見られない数字を返事に出さない
export const supplementaryNutrientNames = [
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
