import { match } from "ts-pattern";
import { z } from "zod";
import type { IdentificationTarget } from "../../src/estimation/domain/estimation-provider";

export type NutritionLabelCase = z.infer<typeof nutritionLabelCaseSchema>;

export const comparedNutrients = [
  "energy_kcal",
  "protein_g",
  "fat_g",
  "carbohydrate_g",
  "salt_equivalent_g",
] as const;

const expectedIngredientSchema = z.discriminatedUnion("source", [
  z.object({
    source: z.literal("nutrition_label"),
    nutrients: z.partialRecord(z.enum(comparedNutrients), z.number().nonnegative()),
  }),
  z.object({ source: z.literal("food_composition") }),
]);

export const nutritionLabelCaseSchema = z.object({
  target: z.discriminatedUnion("type", [
    z.object({ type: z.literal("meal") }),
    z.object({ type: z.literal("dish"), name: z.string().min(1) }),
  ]),
  expected: z.discriminatedUnion("type", [
    z.object({
      type: z.literal("labeled"),
      dishes: z
        .array(
          z.object({
            nameIncludes: z.array(z.string().min(1)),
            ingredients: z.array(expectedIngredientSchema).min(1),
          }),
        )
        .min(1),
    }),
    z.object({ type: z.literal("no_label") }),
  ]),
});

type DishesTarget = Exclude<IdentificationTarget, { type: "ingredient" }>;

export const toIdentificationTarget = (target: NutritionLabelCase["target"]): DishesTarget =>
  match(target)
    .with({ type: "meal" }, (): DishesTarget => ({ type: "meal", caption: undefined }))
    .with({ type: "dish" }, ({ name }): DishesTarget => ({
      type: "dish",
      dish: {
        name,
        separatelyRecordedIngredients: [],
        correctedIngredients: [],
        correctedQuantity: undefined,
      },
    }))
    .exhaustive();
