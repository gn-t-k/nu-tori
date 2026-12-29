import { instrumentWorkflowWithSentry } from "@sentry/cloudflare";
import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { type AnthropicKey, createShopIdentifier } from "../anthropic/create-shop-identifier";
import type { BackgroundOutcome } from "../domain/background-outcome";
import type { StartedLookup } from "../durable-object/find-unfinished-name-key";
import { getCatalogDurableObject } from "../durable-object/get-catalog-durable-object";
import { createSentryOptions } from "../observability/create-sentry-options";
import { reportException } from "../observability/report-exception";
import { stepConfig } from "./step-config";

class LookUpShopWorkflowBase extends WorkflowEntrypoint<Env & AnthropicKey, StartedLookup> {
  override async run(
    { payload: started }: Readonly<WorkflowEvent<StartedLookup>>,
    step: WorkflowStep,
  ): Promise<void> {
    const outcome = await step
      .do("AI に聞いて店を書く", askingConfig, () => identifyShop(this.env, started))
      .catch((error: unknown) => reportFailure(error));
    if (outcome === "settled") return;
    await step.do("失敗を書く", stepConfig, () =>
      getCatalogDurableObject(this.env).recordLookupFailure(started),
    );
  }
}

export const LookUpShopWorkflow = instrumentWorkflowWithSentry(
  createSentryOptions,
  LookUpShopWorkflowBase,
);

// 段の返り値は Cloudflare に残るので、答えの店の名前を返さず、この段の中で Durable Object に書く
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
  const identification = await identifier
    .identify({ registeredNames, words: nameKey }, signal)
    .catch(reportFailure);
  if (identification === "failed") return "failed";
  return getCatalogDurableObject(env).finishIdentification(started, {
    aiCallId,
    nameKey,
    identification:
      signal.aborted && identification.result === "answered"
        ? { result: "failed", errorType: "aborted", usage: identification.usage }
        : identification,
  });
};

const reportFailure = (error: unknown): "failed" => {
  reportException("店の見分けに失敗した", error);
  return "failed";
};

const timeLimitMs = 120_000;
const askingConfig = {
  retries: { limit: 1, delay: "10 seconds", backoff: "constant" },
  timeout: "3 minutes",
} as const;
