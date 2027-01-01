import { z } from "zod";
import type { GuideStandings, MainNutrition } from "../../day-situation/domain";

// 栄養の名前は、道具の引数でも返事でも、成分表の項目の名前にそろえる
export const nutritionSchema = z.object({
  energy_kcal: z.number(),
  protein_g: z.number(),
  fat_g: z.number(),
  carbohydrate_g: z.number(),
});

export type NutritionContent = z.infer<typeof nutritionSchema>;

export const toNutritionContent = (nutrition: MainNutrition | undefined): NutritionContent | null =>
  nutrition === undefined
    ? null
    : {
        energy_kcal: nutrition.energyKcal,
        protein_g: nutrition.protein,
        fat_g: nutrition.fat,
        carbohydrate_g: nutrition.carbohydrate,
      };

const guideStandingSchema = z.enum(["below", "met", "over"]);

export const guideStandingsSchema = z.object({
  energy_kcal: guideStandingSchema,
  protein_g: guideStandingSchema,
  fat_g: guideStandingSchema,
  carbohydrate_g: guideStandingSchema,
});

export const toGuideStandingsContent = (
  standings: GuideStandings,
): z.infer<typeof guideStandingsSchema> => ({
  energy_kcal: standings.energyKcal,
  protein_g: standings.protein,
  fat_g: standings.fat,
  carbohydrate_g: standings.carbohydrate,
});

export const toMainNutrition = (content: NutritionContent): MainNutrition => ({
  energyKcal: content.energy_kcal,
  protein: content.protein_g,
  fat: content.fat_g,
  carbohydrate: content.carbohydrate_g,
});

export const describeNutrition = ({
  energy_kcal,
  protein_g,
  fat_g,
  carbohydrate_g,
}: { [Name in keyof NutritionContent]: number | null }): string =>
  `${energy_kcal ?? "不明"} kcal、P ${protein_g ?? "不明"} g、F ${fat_g ?? "不明"} g、C ${carbohydrate_g ?? "不明"} g`;
