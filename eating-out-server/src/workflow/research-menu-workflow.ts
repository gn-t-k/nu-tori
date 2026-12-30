import { instrumentWorkflowWithSentry } from "@sentry/cloudflare";
import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import type { AnthropicKey } from "../anthropic/anthropic-key";
import { createMenuResearcher } from "../anthropic/create-menu-researcher";
import type { BackgroundOutcome } from "../domain/background-outcome";
import { mapConcurrently } from "../domain/map-concurrently";
import type { StartedSearch } from "../durable-object/find-unfinished-search";
import { getCatalogDurableObject } from "../durable-object/get-catalog-durable-object";
import { createSentryOptions } from "../observability/create-sentry-options";
import { findMenuPages } from "./find-menu-pages";
import { maximumConcurrentBatches } from "./maximum-concurrent-batches";
import { readMenuPages } from "./read-menu-pages";
import { runBackgroundWork, type RunStep } from "./run-background-work";

class ResearchMenuWorkflowBase extends WorkflowEntrypoint<Env & AnthropicKey, StartedSearch> {
  override run(
    { payload: started }: Readonly<WorkflowEvent<StartedSearch>>,
    step: WorkflowStep,
  ): Promise<void> {
    return runBackgroundWork(step, {
      label: "表の調べものに失敗した",
      work: (runStep) => researchMenu(this.env, started, runStep),
      recordFailure: async () => getCatalogDurableObject(this.env).recordSearchFailure(started),
    });
  }
}

export const ResearchMenuWorkflow = instrumentWorkflowWithSentry(
  createSentryOptions,
  ResearchMenuWorkflowBase,
);

const researchMenu = async (
  env: Env & AnthropicKey,
  started: StartedSearch,
  runStep: RunStep,
): Promise<BackgroundOutcome> => {
  const researcher = createMenuResearcher(env);
  if (researcher === undefined) return "failed";
  const found = await runStep(
    "読むページを探す",
    () => findMenuPages(env, started, { researcher, signal: AbortSignal.timeout(timeLimitMs) }),
    researchConfig,
  );
  if (typeof found === "string") return found;
  const outcomes = await mapConcurrently(
    Array.from({ length: found }, (_, batch) => batch),
    {
      limit: maximumConcurrentBatches,
      map: (batch) =>
        runStep(
          `${batch + 1}束目のページを読む`,
          () =>
            readMenuPages(env, started, {
              batch,
              researcher,
              signal: AbortSignal.timeout(timeLimitMs),
            }),
          researchConfig,
        ),
    },
  );
  if (outcomes.includes("failed")) return "failed";
  return runStep("まとめて書く", async () => {
    await getCatalogDurableObject(env).finishSearch(started);
    return "settled";
  });
};

// 段の時間が切れても、動いている AI の呼び出しは止まらないので、その前に切る
const timeLimitMs = 9 * 60 * 1000;
const researchConfig = {
  retries: { limit: 1, delay: "10 seconds", backoff: "constant" },
  timeout: "10 minutes",
} as const;
