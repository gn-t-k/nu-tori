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
    mealCorrectionsUndo: z.string().openapi({
      description:
        "mealCorrections を undo_meal_corrections で元に戻せるか。available（戻せる）、unavailable（戻せない。直しが無いか、直した料理がどれもそのあとに変わった）、undone（元に戻した）。知らない値は unavailable とみなす",
      example: "available",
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
      "返事が当てた食事の直しを元に戻す。直した料理を消し、直す前の料理を新しい ID で同じ食事に作る。直したあとに変わった料理は戻さない。戻せる料理が残っていなければ記録を変えず、返事の今の状態を ai_utterance の変更で届け直す。断らない",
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
    mealCorrectionsUndo: value.mealCorrectionsUndo,
  }),
};
