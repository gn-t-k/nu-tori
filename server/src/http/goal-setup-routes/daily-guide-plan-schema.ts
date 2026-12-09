import { z } from "@hono/zod-openapi";

export const dailyGuidePlanSchema = z
  .object({
    energyKcal: z.number().int(),
    proteinG: z.number().int(),
    fatG: z.number().int(),
    carbohydrateG: z.number().int(),
  })
  .openapi("DailyGuidePlan");

export const toDailyGuidePlan = ({
  energyKcal,
  proteinG,
  fatG,
  carbohydrateG,
}: z.infer<typeof dailyGuidePlanSchema>): z.infer<typeof dailyGuidePlanSchema> => ({
  energyKcal,
  proteinG,
  fatG,
  carbohydrateG,
});
