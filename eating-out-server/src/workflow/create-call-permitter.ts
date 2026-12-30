import type { ResearchActivity } from "../domain/ai-purpose";
import type { AiModel } from "../domain/compute-ai-cost";
import type { PermitCall } from "../domain/menu-researcher";
import type { StartedSearch } from "../durable-object/find-unfinished-search";
import { getCatalogDurableObject } from "../durable-object/get-catalog-durable-object";

export const createCallPermitter = (
  env: Env,
  started: StartedSearch,
  { signal, ...call }: { activity: ResearchActivity; model: AiModel; signal: AbortSignal },
): PermitCall => {
  const permitCall: PermitCall = async (estimate) => {
    const begun = await getCatalogDurableObject(env).beginResearchCall(started, {
      ...call,
      estimate,
    });
    if (begun === undefined) return undefined;
    if (begun.state === "begun") {
      return async (usage) =>
        getCatalogDurableObject(env).recordResearchUsage(begun.aiCallId, usage);
    }
    await scheduler.wait(pollingMilliseconds, { signal });
    return permitCall(estimate);
  };
  return permitCall;
};

const pollingMilliseconds = 2000;
