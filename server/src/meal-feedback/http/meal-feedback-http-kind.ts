import { z } from "@hono/zod-openapi";
import type { HttpRecordKind } from "../../http/sync-routes/http-record-kind";
import type { MealFeedback } from "../domain/meal-feedback";

const mealFeedbackRecordSchema = z
  .object({
    mealId: z.string(),
    body: z.string(),
    asksSetting: z.boolean().openapi({
      description:
        "この文の下で、食事のたびにフィードバックを出すかを聞くか。アカウントで1つの食事だけが true。答えたあとも true のまま",
    }),
  })
  .openapi({
    description:
      "kind が meal_feedback の変更の record。食事のあとに AI が書いたフィードバック。recordId は食事の ID。食事が消えたら kind が meal_feedback_deletion で record が空の変更が届く",
  });

export const mealFeedbackHttpKind: HttpRecordKind<
  MealFeedback,
  never,
  typeof mealFeedbackRecordSchema
> = {
  writes: undefined,
  recordSchema: mealFeedbackRecordSchema,
  toRecord: ({ body, asksSetting }, mealId) => ({ mealId, body, asksSetting }),
};
