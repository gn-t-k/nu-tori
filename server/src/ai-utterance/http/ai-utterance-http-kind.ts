import { z } from "@hono/zod-openapi";
import type { HttpRecordKind } from "../../http/sync-routes/http-record-kind";
import type { AiUtterance } from "../domain/ai-utterance";

const mealCorrectionSchema = z.object({
  type: z.string().openapi({
    description:
      "dish_quantity（料理の量）、dish_name（料理の名前）、dish_deletion（料理の削除）、ingredient_quantity（材料の量）、ingredient_deletion（材料の削除）。知らない値は読み飛ばす",
    example: "dish_quantity",
  }),
  dishId: z.string().optional().openapi({ description: "dish_ で始まる type に付く" }),
  ingredientId: z.string().optional().openapi({ description: "ingredient_ で始まる type に付く" }),
  name: z.string().openapi({ description: "返事を作ったときの、料理か材料の名前" }),
  unit: z.string().optional().openapi({ description: "量の直しに付く" }),
  fromQuantity: z.number().optional().openapi({
    description: "量の直しに付く。返事を作ったときの量",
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
        "この返事が勧める食事の直し方。使う人が「直す」を押すまで記録は変わらない。記録が消えても変わっても残る",
    }),
  })
  .openapi({
    description: "kind が ai_utterance の変更の record。返事は消えない",
  });

export const aiUtteranceHttpKind: HttpRecordKind<
  AiUtterance,
  never,
  typeof aiUtteranceRecordSchema
> = {
  writes: undefined,
  recordSchema: aiUtteranceRecordSchema,
  toRecord: (value) => ({
    id: value.id,
    body: value.body,
    sentTextId: value.sentTextId,
    mealIds: value.mealIds,
    mealCorrections: value.mealCorrections,
  }),
};
