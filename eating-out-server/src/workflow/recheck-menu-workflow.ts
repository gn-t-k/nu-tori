import { instrumentWorkflowWithSentry } from "@sentry/cloudflare";
import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import type { BackgroundOutcome } from "../domain/background-outcome";
import { mapConcurrently } from "../domain/map-concurrently";
import type { RecheckStepOutcome } from "../durable-object/catalog-durable-object";
import type { StartedRecheck } from "../durable-object/find-unfinished-recheck";
import { getCatalogDurableObject } from "../durable-object/get-catalog-durable-object";
import { createSentryOptions } from "../observability/create-sentry-options";
import { maximumConcurrentBatches } from "./maximum-concurrent-batches";
import { openMenuPages } from "./open-menu-pages";
import { runBackgroundWork, type RunStep } from "./run-background-work";

class RecheckMenuWorkflowBase extends WorkflowEntrypoint<Env, StartedRecheck> {
  override run(
    { payload: started }: Readonly<WorkflowEvent<StartedRecheck>>,
    step: WorkflowStep,
  ): Promise<void> {
    return runBackgroundWork(step, {
      label: "表の確かめ直しに失敗した",
      work: (runStep) => recheckMenu(this.env, started, runStep),
      recordFailure: async () => getCatalogDurableObject(this.env).recordRecheckFailure(started),
    });
  }
}

export const RecheckMenuWorkflow = instrumentWorkflowWithSentry(
  createSentryOptions,
  RecheckMenuWorkflowBase,
);

const recheckMenu = async (
  env: Env,
  started: StartedRecheck,
  runStep: RunStep,
): Promise<BackgroundOutcome> => {
  const begun = await runStep("取って照らして書く", async () => {
    const task = await getCatalogDurableObject(env).beginRecheck(started);
    if (task === undefined) return "settled";
    if (task.kind === "pages") return task.batchCount;
    return getCatalogDurableObject(env).finishRecheck(
      started,
      await env.SOURCE_READER.readFingerprint(task.source),
    );
  });
  if (typeof begun === "string") return toBackgroundOutcome(begun);
  const outcomes = await mapConcurrently(
    Array.from({ length: begun }, (_, batch) => batch),
    {
      limit: maximumConcurrentBatches,
      map: (batch) =>
        runStep(
          `${batch + 1}束目のページを開いて照らす`,
          () => comparePages(env, started, batch),
          openingConfig,
        ),
    },
  );
  const finished = outcomes.find((outcome) => outcome !== "unchanged");
  return toBackgroundOutcome(
    finished ??
      (await runStep("確かめたことを書く", async () =>
        getCatalogDurableObject(env).confirmRecheck(started),
      )),
  );
};

const toBackgroundOutcome = (outcome: RecheckStepOutcome): BackgroundOutcome =>
  outcome === "failed" ? "failed" : "settled";

const comparePages = async (
  env: Env,
  started: StartedRecheck,
  batch: number,
): Promise<RecheckStepOutcome> => {
  const begun = await getCatalogDurableObject(env).beginPagesRecheck(started, batch);
  if (begun === undefined) return "settled";
  const opened = await openMenuPages(env.SOURCE_READER, { ...begun, isRendered: false });
  return getCatalogDurableObject(env).finishPagesRecheck(started, {
    batch,
    pages: opened.map((page) =>
      page.result === "opened"
        ? { contentHash: page.contentHash, failure: undefined }
        : { contentHash: null, failure: page.failure },
    ),
    passedHosts: opened.flatMap((page) => (page.result === "opened" ? page.passedHosts : [])),
  });
};

const openingConfig = {
  retries: { limit: 1, delay: "10 seconds", backoff: "constant" },
  timeout: "10 minutes",
} as const;
