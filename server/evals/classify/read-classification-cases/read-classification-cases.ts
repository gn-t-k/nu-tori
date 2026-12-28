import { z } from "zod";
import type { CasePassCount } from "../../case-pass-count";
import {
  classificationCaseVarsSchema,
  describeClassificationCase,
} from "../describe-classification-case";

export const readClassificationCases = (results: unknown): CasePassCount[] => {
  // promptfoo は回し終えた順に並べるので、評価の組の順（--repeat の回は続けて並ぶ）に並べ直す
  const rows = resultsSchema
    .parse(results)
    .results.results.toSorted((a, b) => a.testIdx - b.testIdx);
  const runs = rows.map((result) => ({
    id: describeClassificationCase(result.vars),
    pass:
      result.error == null &&
      (result.gradingResult?.componentResults ?? []).every(({ score }) => score === 0),
  }));
  const ids = [...new Set(runs.map(({ id }) => id))];
  return ids.map((id) => {
    const caseRuns = runs.filter((run) => run.id === id);
    return {
      id,
      passedRuns: caseRuns.filter(({ pass }) => pass).length,
      runCount: caseRuns.length,
    };
  });
};

const resultsSchema = z.object({
  results: z.object({
    results: z.array(
      z.object({
        testIdx: z.number(),
        vars: classificationCaseVarsSchema,
        error: z.string().nullish(),
        gradingResult: z
          .object({ componentResults: z.array(z.object({ score: z.number() })).optional() })
          .nullish(),
      }),
    ),
  }),
});
