import { z } from "@hono/zod-openapi";
import { recordIdSchema } from "../../domain/record-id";
import type { HttpRecordKind } from "../../http/sync-routes/http-record-kind";
import { writeIdSchema } from "../../http/sync-routes/write-id-schema";
import type { AiUtterance } from "../domain/ai-utterance";

const mealCorrectionSchema = z.object({
  type: z.string().openapi({
    description:
      "dish_quantity（料理の量）、dish_name（料理の名前）、dish_deletion（料理の削除）、ingredient_quantity（材料の量）、ingredient_deletion（材料の削除）。知らない値は読み飛ばす",
    example: "dish_quantity",
  }),
  mealId: z.string(),
  dishId: z.string().openapi({ description: "ingredient_ で始まる type では、材料の料理" }),
  ingredientId: z.string().optional().openapi({ description: "ingredient_ で始まる type に付く" }),
  dishName: z.string().optional().openapi({
    description: "ingredient_ で始まる type に付く。材料の料理の、直す前の名前",
  }),
  name: z.string().openapi({ description: "直す前の、料理か材料の名前" }),
  unit: z.string().optional().openapi({ description: "量の直しに付く" }),
  fromQuantity: z.number().optional().openapi({
    description: "量の直しに付く。直す前の量",
  }),
  toQuantity: z.number().optional().openapi({ description: "量の直しに付く。直したあとの量" }),
  toName: z.string().optional().openapi({
    description: "dish_name に付く。直したあとの名前",
  }),
});

const aiUtteranceRecordSchema = z
  .object({
    id: z.string().openapi({ description: "返事の生成の ID（見守る要求の最初に流す ID と同じ）" }),
    body: z.string(),
    sentTextId: z.string().openapi({
      description: "応える送った文章の ID。時刻とタイムゾーンはこの文章のものを使う",
    }),
    mealIds: z.array(z.string()).openapi({
      description: "指し示す食事の ID。並びが返事の中の並び。食事が消えても残る",
    }),
    mealCorrections: z.array(mealCorrectionSchema).openapi({
      description:
        "この返事を書いたときに、サーバーが当てた食事の直し。記録が消えても変わっても、元に戻しても残る",
    }),
    mealCorrectionsUndone: z.boolean().openapi({
      description: "undo_meal_corrections が届いたか",
    }),
  })
  .openapi({
    description: "kind が ai_utterance の変更の record。返事は消えない",
  });

const undoMealCorrectionsWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("undo_meal_corrections"),
    aiUtteranceId: recordIdSchema,
  })
  .openapi("UndoMealCorrectionsWrite", {
    description:
      "返事が当てた食事の直しを元に戻す。サーバーが戻すのは、dish_name・dish_deletion・ingredient_deletion のどれかがある料理で、直す前の料理を新しい ID で同じ食事に作る。量だけを直した料理は、端末が update_dish と update_ingredient で戻す。直したあとに変えた料理は戻さない。断らない",
  });

export const aiUtteranceHttpKind: HttpRecordKind<
  AiUtterance,
  typeof undoMealCorrectionsWriteSchema,
  typeof aiUtteranceRecordSchema
> = {
  writes: {
    schemas: [undoMealCorrectionsWriteSchema],
    toWrite: ({ id, type, aiUtteranceId }) => ({ id, type, aiUtteranceId }),
  },
  recordSchema: aiUtteranceRecordSchema,
  toRecord: (value) => ({
    id: value.id,
    body: value.body,
    sentTextId: value.sentTextId,
    mealIds: value.mealIds,
    mealCorrections: value.mealCorrections,
    mealCorrectionsUndone: value.mealCorrectionsUndone,
  }),
};
