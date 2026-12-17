import { mkdir } from "node:fs/promises";
import path from "node:path";
import { describeCommit } from "./describe-commit";
import { evalSuites } from "./eval-suites";
import { exitIfEvalKeyFails } from "./exit-if-eval-key-fails";
import { parseEvalArguments } from "./parse-eval-arguments";
import { runPromptfoo } from "./run-promptfoo";
import { serverDirectory } from "./server-directory";

const { suiteName, rest, repeat } = parseEvalArguments(
  process.argv.slice(2),
  "tsx evals/run-eval.ts <classify|reply> [--repeat N]",
);
if (rest.length > 0) {
  throw new Error(`知らない引数: ${rest.join(" ")}`);
}
const suite = evalSuites[suiteName];

await exitIfEvalKeyFails();
const scratchDirectory = path.join(serverDirectory, ".scratch");
await mkdir(scratchDirectory, { recursive: true });
const results = await runPromptfoo({
  directory: serverDirectory,
  configPath: suite.configPath,
  repeat,
  repeatedCases: suite.repeatedCases,
  outputPath: path.join(scratchDirectory, `${suiteName}-results.json`),
});
const { summary, passed } = suite.summarize(results);
console.log(
  [
    `評価したコミット: ${describeCommit(serverDirectory)}`,
    `場面ごとに回した数: ${suite.repeatedCases === "failing" ? `1（落ちた場面は ${repeat}）` : repeat}`,
    "",
    summary,
  ].join("\n"),
);
if (!passed) {
  process.exitCode = 1;
}
