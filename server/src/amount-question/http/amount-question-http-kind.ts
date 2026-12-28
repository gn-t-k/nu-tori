import { z } from "@hono/zod-openapi";
import { recordIdSchema } from "../../domain/record-id";
import type { SyncWrite } from "../../domain/sync-write";
import type { HttpRecordKind } from "../../http/sync-routes/http-record-kind";
import { writeIdSchema } from "../../http/sync-routes/write-id-schema";
import type { AmountQuestion } from "../domain/amount-question";

const amountQuestionRecordSchema = z
  .object({
    mealId: z.string(),
    ingredientId: z.string().openapi({ description: "量を聞く材料の ID" }),
    subject: z.string().openapi({ description: "聞く食べ物の呼び名", example: "ご飯" }),
    estimatedGrams: z.number().openapi({
      description:
        "聞いたときの見積もり。材料の今の量がこれと違えば、答えのほかの道で直っているので、聞かない",
    }),
    choices: z.array(z.object({ label: z.string(), grams: z.number() })).openapi({
      description: "選ぶ量。並びの順に出す",
      example: [{ label: "大盛り", grams: 300 }],
    }),
    answeredGrams: z.number().optional().openapi({ description: "答えた量。答える前は省く" }),
    rememberedNoteId: z.string().optional().openapi({
      description:
        "この答えで足した、覚えていることの ID。同じ答えが続いて覚えたときだけ付く。元に戻すときは、覚えていることを消す",
    }),
  })
  .openapi({
    description:
      "kind が amount_question の変更の record。推定した食事の主食の量を聞く質問。recordId は食事の ID。食事が消えたら kind が amount_question_deletion で record が空の変更が届く",
  });

const answerAmountQuestionWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("answer_amount_question"),
    mealId: recordIdSchema,
    grams: z.number().openapi({
      description:
        "食べた量。材料の量は変えないので、材料の量を直す update_ingredient も一緒に送る。答え直すときも同じ",
    }),
  })
  .openapi("AnswerAmountQuestionWrite");

export const amountQuestionHttpKind: HttpRecordKind<
  AmountQuestion,
  typeof answerAmountQuestionWriteSchema,
  typeof amountQuestionRecordSchema
> = {
  writes: {
    schemas: [answerAmountQuestionWriteSchema],
    toWrite: ({ id, type, mealId, grams }): SyncWrite => ({ id, type, mealId, grams }),
  },
  recordSchema: amountQuestionRecordSchema,
  toRecord: ({ ingredientId, subject, estimatedGrams, choices, answer }, mealId) => ({
    mealId,
    ingredientId,
    subject,
    estimatedGrams,
    choices: [...choices],
    answeredGrams: answer?.grams,
    rememberedNoteId: answer?.rememberedNoteId,
  }),
};
