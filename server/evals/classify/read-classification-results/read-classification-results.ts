import { z } from "zod";
import {
  classificationCaseVarsSchema,
  describeClassificationCase,
} from "../describe-classification-case";
import type { ClassificationErrorKind } from "../judge-classification-error";

export const readClassificationResults = (
  results: unknown,
):
  | { status: "complete"; mealAsChat: number; chatAsMeal: number }
  | { status: "incomplete"; errorCount: number; failures: { text: string; reason: string }[] } => {
  const { prompts, results: rows } = resultsSchema.parse(results).results;
  const haiku = prompts.find(({ provider }) => provider === "haiku");
  if (haiku === undefined) {
    throw new Error("結果に haiku の提供元が無い");
  }
  const { testErrorCount, namedScores } = haiku.metrics;
  if (testErrorCount > 0) {
    const failures = rows.flatMap(({ vars, error }) =>
      error == null
        ? []
        : [{ text: describeClassificationCase(vars), reason: error.split("\n")[0] ?? "" }],
    );
    return { status: "incomplete", errorCount: testErrorCount, failures };
  }
  return {
    status: "complete",
    mealAsChat: readCount(namedScores, "meal_as_chat"),
    chatAsMeal: readCount(namedScores, "chat_as_meal"),
  };
};

const resultsSchema = z.object({
  results: z.object({
    prompts: z.array(
      z.object({
        provider: z.string(),
        metrics: z.object({
          testErrorCount: z.number(),
          namedScores: z.record(z.string(), z.number()),
        }),
      }),
    ),
    results: z.array(z.object({ vars: classificationCaseVarsSchema, error: z.string().nullish() })),
  }),
});

const readCount = (namedScores: Record<string, number>, name: ClassificationErrorKind): number => {
  const count = namedScores[name];
  if (count === undefined) {
    throw new Error(`結果に ${name} の数が無い`);
  }
  return count;
};
