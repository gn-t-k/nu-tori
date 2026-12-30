import type { WorkflowStep, WorkflowStepConfig } from "cloudflare:workers";
import type { BackgroundOutcome } from "../domain/background-outcome";
import { isReported, reportAndThrow } from "../observability/report-and-throw";
import { reportException } from "../observability/report-exception";

// 段の返り値は Cloudflare に残るので、結果の種類と数だけを返せるようにする
export type RunStep = <T extends string | number>(
  name: string,
  run: () => Promise<T>,
  config?: WorkflowStepConfig,
) => Promise<T>;

export type BackgroundWork = {
  label: string;
  work: (runStep: RunStep) => Promise<BackgroundOutcome>;
  recordFailure: () => Promise<void>;
};

export const runBackgroundWork = async (
  step: WorkflowStep,
  { label, work, recordFailure }: BackgroundWork,
): Promise<void> => {
  const outcome = await work((name, run, config = defaultConfig) =>
    step.do(name, config, () => run().catch(reportAndThrow(label))),
  ).catch((error: unknown): BackgroundOutcome => {
    if (!isReported(error)) reportException(label, error);
    return "failed";
  });
  if (outcome === "settled") return;
  await step.do("失敗を書く", defaultConfig, () => recordFailure().catch(reportAndThrow(label)));
};

const defaultConfig = {
  retries: { limit: 2, delay: "10 seconds", backoff: "constant" },
  timeout: "2 minutes",
} as const;
