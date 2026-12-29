import { R } from "@praha/byethrow";
import { instrumentWorkflowWithSentry } from "@sentry/cloudflare";
import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import type { RecheckOutcome } from "../domain/recheck-outcome";
import type { StartedRecheck } from "../durable-object/find-unfinished-recheck";
import { getCatalogDurableObject } from "../durable-object/get-catalog-durable-object";
import { readStopsSince } from "../durable-object/read-stops";
import { createSentryOptions } from "../observability/create-sentry-options";
import { reportException } from "../observability/report-exception";
import { settleReaderCall } from "../settle-reader-call";

class RecheckMenuWorkflowBase extends WorkflowEntrypoint<Env, StartedRecheck> {
  override async run(
    { payload: started }: Readonly<WorkflowEvent<StartedRecheck>>,
    step: WorkflowStep,
  ): Promise<void> {
    const outcome = await step
      .do("取って照らす", stepConfig, () => compareSource(this.env, started))
      .catch((error: unknown): RecheckOutcome => {
        reportException("表の確かめ直しに失敗した", error);
        return "source_error";
      });
    await step.do("結果を書く", stepConfig, () =>
      getCatalogDurableObject(this.env).recordRecheck(started, outcome),
    );
  }
}

export const RecheckMenuWorkflow = instrumentWorkflowWithSentry(
  createSentryOptions,
  RecheckMenuWorkflowBase,
);

// 段の返り値は Cloudflare に残るので、通ったホストを返さず、止まっていないかをここで見る
const compareSource = async (env: Env, started: StartedRecheck): Promise<RecheckOutcome> => {
  const target = await getCatalogDurableObject(env).readRecheckSource(started);
  if (target === undefined) return "stopped";
  const reading = await settleReaderCall(env.SOURCE_READER.readFingerprint(target.source));
  if (R.isFailure(reading)) {
    return reading.error.reason === "stopped" ? "source_error" : reading.error.reason;
  }
  const { contentHash, passedHosts } = reading.value;
  const stopChecks = await readStopsSince(env, new Date(started.startedAt));
  if (stopChecks.isShopStopped({ names: [], domains: passedHosts })) return "stopped";
  return contentHash === target.contentHash ? "unchanged" : "content_changed";
};

const stepConfig = {
  retries: { limit: 2, delay: "10 seconds", backoff: "constant" },
  timeout: "2 minutes",
} as const;
