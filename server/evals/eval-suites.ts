import { readClassificationCases } from "./classify/read-classification-cases";
import { summarizeClassificationResults } from "./classify/summarize-classification-results";
import type { CasePassCount } from "./case-pass-count";
import type { RepeatedCases } from "./run-promptfoo";
import { readReplyResults } from "./reply/read-reply-results";
import { summarizeReplyResults } from "./reply/summarize-reply-results";

export const evalSuites = {
  classify: {
    configPath: "evals/classify/promptfooconfig.ts",
    repeatedCases: "all",
    summarize: summarizeClassificationResults,
    readCases: readClassificationCases,
  },
  reply: {
    configPath: "evals/reply/promptfooconfig.ts",
    repeatedCases: "failing",
    summarize: summarizeReplyResults,
    readCases: (results) =>
      readReplyResults(results).map(({ id, runs }) => ({
        id,
        passedRuns: runs.filter(({ pass }) => pass).length,
        runCount: runs.length,
      })),
  },
} as const satisfies Record<string, EvalSuite>;

export type EvalSuiteName = keyof typeof evalSuites;

type EvalSuite = {
  configPath: string;
  repeatedCases: RepeatedCases;
  summarize: (results: unknown) => { summary: string; passed: boolean };
  readCases: (results: unknown) => CasePassCount[];
};
