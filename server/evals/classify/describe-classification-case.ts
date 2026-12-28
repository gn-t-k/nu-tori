import { z } from "zod";

export const classificationCaseVarsSchema = z.object({
  text: z.string(),
  recentMeals: z.string().optional(),
});

export const describeClassificationCase = ({
  text,
  recentMeals,
}: z.infer<typeof classificationCaseVarsSchema>): string =>
  recentMeals === undefined ? text : `${text}（直近の食事: ${recentMeals}）`;
