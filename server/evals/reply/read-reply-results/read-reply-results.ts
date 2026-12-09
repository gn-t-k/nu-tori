import { z } from "zod";

export const readReplyResults = (
  results: unknown,
): {
  id: string;
  runs: {
    pass: boolean;
    output: string | undefined;
    failures: { rubric: string; reason: string }[];
  }[];
}[] => {
  // promptfoo は回し終えた順に並べるので、評価の組の順（--repeat の回は続けて並ぶ）に並べ直す
  const rows = resultsSchema
    .parse(results)
    .results.results.toSorted((a, b) => a.testIdx - b.testIdx);
  const runs = rows.map((result) => {
    const failures = (result.gradingResult?.componentResults ?? [])
      .filter(({ pass }) => !pass)
      .map(({ assertion, reason }) => ({
        rubric: assertion.type === "llm-rubric" ? String(assertion.value) : "長さと指し示す食事",
        reason,
      }));
    return {
      id: result.testCase.description,
      pass: result.success,
      output: result.response?.output,
      failures:
        result.success || failures.length > 0
          ? failures
          : [{ rubric: "返事を作る", reason: result.error?.split("\n")[0] ?? "理由が無い" }],
    };
  });
  const ids = [...new Set(runs.map(({ id }) => id))];
  return ids.map((id) => ({
    id,
    runs: runs
      .filter((run) => run.id === id)
      .map(({ pass, output, failures }) => ({ pass, output, failures })),
  }));
};

const resultsSchema = z.object({
  results: z.object({
    results: z.array(
      z.object({
        success: z.boolean(),
        testIdx: z.number(),
        testCase: z.object({ description: z.string() }),
        response: z.object({ output: z.string().optional() }).nullish(),
        error: z.string().nullish(),
        gradingResult: z
          .object({
            componentResults: z
              .array(
                z.object({
                  assertion: z.object({ type: z.string(), value: z.unknown() }),
                  pass: z.boolean(),
                  reason: z.string(),
                }),
              )
              .optional(),
          })
          .nullish(),
      }),
    ),
  }),
});
