import { z } from "@hono/zod-openapi";
import { recordIdSchema } from "../../domain/record-id";
import type { SyncWrite } from "../../domain/sync-write";
import type { HttpRecordKind } from "../../http/sync-routes/http-record-kind";
import { writeIdSchema } from "../../http/sync-routes/write-id-schema";
import { mealSlotSchema, toWireMealSlot } from "../../meal/http/meal-slot-schema";
import { missingMealAnswers, type MissingMealQuestion } from "../domain/missing-meal-question";

const answerSchema = z.enum(missingMealAnswers);

const missingMealQuestionRecordSchema = z
  .object({
    id: z.string(),
    slot: mealSlotSchema.openapi({ description: "記録の無い日が多い食事" }),
    askedOn: z.string().openapi({
      description:
        "聞いた週の見直しの effectiveOn（月曜）。タイムラインの、その週の振り返りの下に出す",
      example: "2026-10-19",
    }),
    missingDayCount: z.number().int().openapi({
      description:
        "askedOn の前の 14 日のうち、食事を記録したのに、この食事の時間帯の記録が無い日の数",
    }),
    answer: answerSchema.optional().openapi({
      description:
        "食べないことが多ければ skipped、書き忘れが多ければ forgotten。選んでいなければ省く",
    }),
  })
  .openapi({
    description:
      "kind が missing_meal_question の変更の record。同じ食事の記録がいつも無い人に、食べていないのか書き忘れなのかを聞く質問。朝・昼・夜それぞれ一度だけ届く",
  });

const answerMissingMealQuestionWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("answer_missing_meal_question"),
    questionId: recordIdSchema,
    answer: answerSchema
      .optional()
      .openapi({ description: "省くと、選んでいないに戻す。次の週の見直しから使う" }),
  })
  .openapi("AnswerMissingMealQuestionWrite");

export const missingMealQuestionHttpKind: HttpRecordKind<
  MissingMealQuestion,
  typeof answerMissingMealQuestionWriteSchema,
  typeof missingMealQuestionRecordSchema
> = {
  writes: {
    schemas: [answerMissingMealQuestionWriteSchema],
    toWrite: ({ id, type, questionId, answer }): SyncWrite => ({ id, type, questionId, answer }),
  },
  recordSchema: missingMealQuestionRecordSchema,
  toRecord: ({ id, slot, askedOn, missingDayCount, answer }) => ({
    id,
    slot: toWireMealSlot(slot),
    askedOn,
    missingDayCount,
    answer,
  }),
};
