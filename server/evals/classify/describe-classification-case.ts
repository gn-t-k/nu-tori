import { z } from "zod";

export const classificationCaseVarsSchema = z.object({
  text: z.string(),
  photo: z.string().optional(),
  recentMeals: z.string().optional(),
});

export const describeClassificationCase = ({
  text,
  photo,
  recentMeals,
}: z.infer<typeof classificationCaseVarsSchema>): string =>
  [
    text,
    photo === undefined ? "" : `（写真: ${photo}）`,
    recentMeals === undefined ? "" : `（直近の食事: ${recentMeals}）`,
  ].join("");
