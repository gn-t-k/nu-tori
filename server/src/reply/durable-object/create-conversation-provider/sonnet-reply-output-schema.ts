import { z } from "zod";
import { recordIdSchema } from "../../../domain/record-id";

// Sonnet 5.5 の返事の答え。body を先に置く（構造化出力はこの順に出すので、流しながら本文を先に読める）
export const sonnetReplyOutputSchema = z.object({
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
