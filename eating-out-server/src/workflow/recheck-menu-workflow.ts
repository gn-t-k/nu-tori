import { instrumentWorkflowWithSentry } from "@sentry/cloudflare";
import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import type { BackgroundOutcome } from "../domain/background-outcome";
import type { StartedRecheck } from "../durable-object/find-unfinished-recheck";
import { getCatalogDurableObject } from "../durable-object/get-catalog-durable-object";
import { createSentryOptions } from "../observability/create-sentry-options";
import { runBackgroundWork } from "./run-background-work";

class RecheckMenuWorkflowBase extends WorkflowEntrypoint<Env, StartedRecheck> {
  override run(
    { payload: started }: Readonly<WorkflowEvent<StartedRecheck>>,
    step: WorkflowStep,
  ): Promise<void> {
    return runBackgroundWork(step, {
      label: "表の確かめ直しに失敗した",
      name: "取って照らして書く",
      work: () => recheckMenu(this.env, started),
      recordFailure: async () => getCatalogDurableObject(this.env).recordRecheckFailure(started),
    });
  }
}

export const RecheckMenuWorkflow = instrumentWorkflowWithSentry(
  createSentryOptions,
  RecheckMenuWorkflowBase,
);

const recheckMenu = async (env: Env, started: StartedRecheck): Promise<BackgroundOutcome> => {
  const source = await getCatalogDurableObject(env).beginRecheck(started);
  if (source === undefined) return "settled";
  const reading = await env.SOURCE_READER.readFingerprint(source);
  return getCatalogDurableObject(env).finishRecheck(started, reading);
};
