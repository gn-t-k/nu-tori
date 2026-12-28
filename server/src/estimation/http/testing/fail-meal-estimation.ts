import { LlmCallError } from "../../../domain/llm-call-error";
import { mockCreateEstimationProviderError } from "../../durable-object/create-estimation-provider/create-estimation-provider.mock";
import { runEstimationAlarm } from "./run-estimation-alarm";
import type { useFakeClock } from "./use-fake-clock";

export const failMealEstimation = async (
  accountId: string,
  clock: ReturnType<typeof useFakeClock>,
) => {
  mockCreateEstimationProviderError(new LlmCallError({ errorType: "api_error" }));
  await runEstimationAlarm(accountId);
  clock.advance(15_000);
  await runEstimationAlarm(accountId);
  clock.advance(30_000);
  await runEstimationAlarm(accountId);
};
