import { instrumentWorkflowWithSentry } from "@sentry/cloudflare";
import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import type { BackgroundOutcome } from "../domain/background-outcome";
import type { StartedRecheck } from "../durable-object/find-unfinished-recheck";
import { getCatalogDurableObject } from "../durable-object/get-catalog-durable-object";
import { createSentryOptions } from "../observability/create-sentry-options";
import { reportException } from "../observability/report-exception";
import { settleReaderCall } from "../settle-reader-call";
import { stepConfig } from "./step-config";

class RecheckMenuWorkflowBase extends WorkflowEntrypoint<Env, StartedRecheck> {
  override async run(
    { payload: started }: Readonly<WorkflowEvent<StartedRecheck>>,
    step: WorkflowStep,
  ): Promise<void> {
    const outcome = await step
      .do("取って照らして書く", stepConfig, () => recheckMenu(this.env, started))
      .catch((error: unknown): BackgroundOutcome => {
        reportException("表の確かめ直しに失敗した", error);
        return "failed";
      });
    if (outcome === "settled") return;
    await step.do("失敗を書く", stepConfig, () =>
      getCatalogDurableObject(this.env).recordRecheckFailure(started),
    );
  }
}

export const RecheckMenuWorkflow = instrumentWorkflowWithSentry(
  createSentryOptions,
  RecheckMenuWorkflowBase,
);

const recheckMenu = async (env: Env, started: StartedRecheck): Promise<BackgroundOutcome> => {
  const source = await getCatalogDurableObject(env).beginRecheck(started);
  if (source === undefined) return "settled";
  const reading = await settleReaderCall(env.SOURCE_READER.readFingerprint(source));
  return getCatalogDurableObject(env).finishRecheck(started, reading);
};
