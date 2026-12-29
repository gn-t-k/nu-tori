import type { WorkflowStep, WorkflowStepConfig } from "cloudflare:workers";
import type { BackgroundOutcome } from "../domain/background-outcome";
import { isReported, reportAndThrow } from "../observability/report-and-throw";
import { reportException } from "../observability/report-exception";

export type BackgroundWork = {
  label: string;
  name: string;
  config?: WorkflowStepConfig;
  work: () => Promise<BackgroundOutcome>;
  recordFailure: () => Promise<void>;
};

export const runBackgroundWork = async (
  step: WorkflowStep,
  { label, name, config = defaultConfig, work, recordFailure }: BackgroundWork,
): Promise<void> => {
  const outcome = await step
    .do(name, config, () => work().catch(reportAndThrow(label)))
    .catch((error: unknown): BackgroundOutcome => {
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
