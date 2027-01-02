import { z } from "zod";

const amount = z.number().nonnegative();
const instant = z.iso.datetime().transform((value) => new Date(value));

export const foundAnswerSchema = z.object({
  answer: z.literal("found"),
  match: z.enum(["exact", "name", "similar"]),
  items: z.array(
    z.object({
      name: z.string().min(1),
      section: z.string().nullable(),
      sizes: z.array(
        z.object({
          size: z.string().nullable(),
          kcal: amount,
          protein: amount.nullable(),
          fat: amount.nullable(),
          carbohydrate: amount.nullable(),
          salt: amount.nullable(),
          others: z.array(z.object({ nutrient: z.string(), amount, unit: z.string() })),
          valuesChangedAt: instant,
        }),
      ),
    }),
  ),
  omittedItems: z.number(),
  source: z.object({
    shop: z.string().min(1),
    url: z.url({ protocol: /^https$/ }),
    checkedAt: instant,
  }),
});

export const searchAnswerSchema = z.discriminatedUnion("answer", [
  foundAnswerSchema,
  z.object({
    answer: z.literal("not_found"),
    itemNames: z.array(z.string().min(1)).default([]),
  }),
  z.object({ answer: z.enum(["choose_shop", "pending", "failed"]) }),
]);
