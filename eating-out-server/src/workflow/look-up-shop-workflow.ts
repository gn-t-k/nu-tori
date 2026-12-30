import { instrumentWorkflowWithSentry } from "@sentry/cloudflare";
import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import type { AnthropicKey } from "../anthropic/anthropic-key";
import { createShopIdentifier } from "../anthropic/create-shop-identifier";
import type { BackgroundOutcome } from "../domain/background-outcome";
import type { StartedLookup } from "../durable-object/find-unfinished-name-key";
import { getCatalogDurableObject } from "../durable-object/get-catalog-durable-object";
import { createSentryOptions } from "../observability/create-sentry-options";
import { runBackgroundWork } from "./run-background-work";

class LookUpShopWorkflowBase extends WorkflowEntrypoint<Env & AnthropicKey, StartedLookup> {
  override run(
    { payload: started }: Readonly<WorkflowEvent<StartedLookup>>,
    step: WorkflowStep,
  ): Promise<void> {
    return runBackgroundWork(step, {
      label: "店の見分けに失敗した",
      work: (runStep) =>
        runStep("AI に聞いて店を書く", () => identifyShop(this.env, started), askingConfig),
      recordFailure: async () => getCatalogDurableObject(this.env).recordLookupFailure(started),
    });
  }
}

export const LookUpShopWorkflow = instrumentWorkflowWithSentry(
  createSentryOptions,
  LookUpShopWorkflowBase,
);

const identifyShop = async (
  env: Env & AnthropicKey,
  started: StartedLookup,
): Promise<BackgroundOutcome> => {
  const identifier = createShopIdentifier(env);
  if (identifier === undefined) return "failed";
  const begun = await getCatalogDurableObject(env).beginIdentification(started, identifier.model);
  if (begun === undefined) return "settled";
  const { aiCallId, nameKey, registeredNames } = begun;
  const signal = AbortSignal.timeout(timeLimitMs);
  const identification = await identifier.identify({ registeredNames, words: nameKey }, signal);
  return getCatalogDurableObject(env).finishIdentification(started, {
    aiCallId,
    nameKey,
    identification:
      signal.aborted && identification.result === "answered"
        ? { result: "failed", errorType: "aborted", usage: identification.usage }
        : identification,
  });
};

const timeLimitMs = 120_000;
const askingConfig = {
  retries: { limit: 1, delay: "10 seconds", backoff: "constant" },
  timeout: "3 minutes",
} as const;
