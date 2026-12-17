import { env } from "cloudflare:workers";
import { vi } from "vitest";
import type { mockCreateEstimationProviderOk } from "../../durable-object/create-estimation-provider/create-estimation-provider.mock";
import type { EstimationProvider } from "../../domain/estimation-provider";

export const readIdentifyWrittenMealsRequests = (
  spy: ReturnType<typeof mockCreateEstimationProviderOk>,
): Parameters<EstimationProvider["identifyWrittenMeals"]>[0][] => {
  const provider = spy.getMockImplementation()?.(env, "account-of-reader");
  return provider === undefined
    ? []
    : vi.mocked(provider.identifyWrittenMeals).mock.calls.map(([request]) => request);
};
