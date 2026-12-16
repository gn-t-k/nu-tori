import { spawnSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { serverDirectory } from "./server-directory";

// 通らない場面があると promptfoo は 100 で終わるので、それは回し終えたとみなす
export type RepeatedCases = "all" | "failing";

export const runPromptfoo = async ({
  directory,
  configPath,
  repeat,
  repeatedCases,
  outputPath,
}: {
  directory: string;
  configPath: string;
  repeat: number;
  repeatedCases: RepeatedCases;
  outputPath: string;
}): Promise<unknown> => {
  if (repeatedCases === "all" || repeat === 1) {
    return runOnce({ directory, configPath, repeat, outputPath, filterFailing: undefined });
  }
  const first = await runOnce({
    directory,
    configPath,
    repeat: 1,
    outputPath,
    filterFailing: undefined,
  });
  const firstRows = resultsSchema.parse(first).results.results;
  if (firstRows.every(({ success }) => success)) {
    return first;
  }
  const retried = await runOnce({
    directory,
    configPath,
    repeat: repeat - 1,
    outputPath: outputPath.replace(/\.json$/, "-failing.json"),
    filterFailing: outputPath,
  });
  const merged = mergeRetriedRows(first, retried);
  await writeFile(outputPath, JSON.stringify(merged));
  return merged;
};

export const mergeRetriedRows = (first: unknown, retried: unknown): unknown => {
  const firstResults = resultsSchema.parse(first);
  const testIdxById = new Map(
    firstResults.results.results.map(({ testIdx, testCase }) => [testCase.description, testIdx]),
  );
  const retriedRows = resultsSchema.parse(retried).results.results.map((row) => ({
    ...row,
    testIdx: testIdxById.get(row.testCase.description) ?? row.testIdx,
  }));
  return {
    ...firstResults,
    results: {
      ...firstResults.results,
      results: [...firstResults.results.results, ...retriedRows],
    },
  };
};

const runOnce = async ({
  directory,
  configPath,
  repeat,
  outputPath,
  filterFailing,
}: {
  directory: string;
  configPath: string;
  repeat: number;
  outputPath: string;
  filterFailing: string | undefined;
}): Promise<unknown> => {
  const promptfoo = path.join(serverDirectory, "node_modules", ".bin", "promptfoo");
  const { status } = spawnSync(
    promptfoo,
    [
      "eval",
      "-c",
      configPath,
      "--repeat",
      String(repeat),
      ...(filterFailing === undefined ? [] : ["--filter-failing", filterFailing]),
      "-o",
      outputPath,
      "--no-cache",
      "--no-write",
      "--no-table",
    ],
    {
      cwd: directory,
      stdio: "inherit",
      env: { ...process.env, PROMPTFOO_DISABLE_TELEMETRY: "1", PROMPTFOO_DISABLE_UPDATE: "1" },
    },
  );
  // 通らない場面があったときの終わり方（既定の PROMPTFOO_FAILED_TEST_EXIT_CODE）
  const failedTestExitCode = 100;
  if (status !== 0 && status !== failedTestExitCode) {
    throw new Error(`promptfoo が終わり方 ${status} で止まった`);
  }
  return JSON.parse(await readFile(outputPath, "utf8"));
};

const resultsSchema = z.looseObject({
  results: z.looseObject({
    results: z.array(
      z.looseObject({
        success: z.boolean(),
        testIdx: z.number(),
        testCase: z.looseObject({ description: z.string() }),
      }),
    ),
  }),
});
