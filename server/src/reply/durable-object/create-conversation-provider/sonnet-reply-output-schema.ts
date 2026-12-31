import { z } from "zod";
import { isCalendarDay } from "../../../domain/is-calendar-day";
import { recordIdSchema } from "../../../domain/record-id";

const eatenAtSchema = z.string().refine((value) => {
  const [day = "", time = "", ...rest] = value.split("T");
  return isCalendarDay(day) && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) && rest.length === 0;
});

// Sonnet 5.5 の返事の答え。構造化出力はこの順に出す。流しながら本文を早く読めるように body を先に置き、その前は repeatedMeals だけにする。body から始めると、前の食事を探す前に「調べます」と書き始めた（30回中20回。#1551）
export const sonnetReplyOutputSchema = z.object({
  repeatedMeals: z.array(
    z.object({ eatenAt: eatenAtSchema, dishNames: z.array(z.string()).min(1) }),
  ),
  body: z.string(),
  mealIds: z.array(recordIdSchema),
});

const correctionTargetSchema = z.object({ name: z.string(), number: z.int() });

const correctionsSchema = z.array(
  z.discriminatedUnion("change", [
    correctionTargetSchema.extend({
      change: z.literal("multiply"),
      numerator: z.int(),
      denominator: z.int(),
    }),
    correctionTargetSchema.extend({
      change: z.literal("set"),
      quantity: z.number(),
      unit: z.string(),
    }),
    correctionTargetSchema.extend({ change: z.literal("rename"), toName: z.string() }),
    correctionTargetSchema.extend({ change: z.literal("remove") }),
  ]),
);

export const sonnetReplyOutputSchemaWithMealCorrections = sonnetReplyOutputSchema.extend({
  corrections: correctionsSchema,
});

export const sonnetReplyAnswerSchema = sonnetReplyOutputSchema.extend({
  corrections: correctionsSchema.default([]),
});
