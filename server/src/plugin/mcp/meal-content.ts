import { z } from "zod";
import type { PluginMeal } from "../domain/read-plugin-today";
import { describeNutrition, nutritionSchema, toNutritionContent } from "./nutrition-content";
import { describeLocalDateTime, toLocalDateTime } from "./to-local-date-time";

export const mealSchema = z.object({
  mealId: z.string().describe("delete_meal に渡す ID"),
  eatenAt: z.string().describe("食べた現地の日時"),
  dishes: z
    .array(z.object({ name: z.string(), nutrition: nutritionSchema.nullable() }))
    .nullable()
    .describe("推定中で、料理がまだ分からない食事では null"),
  total: nutritionSchema.nullable().describe("栄養が分からない料理が混じると null"),
});

export type MealContent = z.infer<typeof mealSchema>;

export const toMealContent = (
  { id, eatenAt, dishes, total }: PluginMeal,
  timeZone: string,
): MealContent => ({
  mealId: id,
  eatenAt: toLocalDateTime(eatenAt, timeZone),
  dishes:
    dishes?.map(({ name, nutrition }) => ({ name, nutrition: toNutritionContent(nutrition) })) ??
    null,
  total: toNutritionContent(total),
});

export const describeMeal = ({ mealId, eatenAt, dishes, total }: MealContent): string =>
  `${describeLocalDateTime(eatenAt)} ${
    dishes === null
      ? "推定中の食事"
      : dishes.length === 0
        ? "料理の無い食事"
        : dishes.map(({ name }) => name).join("・")
  }: ${total === null ? "栄養はまだ分からない" : describeNutrition(total)}（mealId: ${mealId}）`;
