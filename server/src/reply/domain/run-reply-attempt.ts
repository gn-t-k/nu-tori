import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { SentText } from "../../sent-text/domain/sent-text";
import { buildReplyContext } from "./build-reply-context";
import type { ConversationProvider, GeneratedReply } from "./conversation-provider";
import { listReferableMealIds } from "./list-referable-meal-ids";
import { planMealCorrections } from "./plan-meal-corrections";
import type { ReplyAttemptOutcome } from "./reply-attempt-outcome";
import { replyAttemptTimeLimitMs } from "./reply-attempt-time-limit-ms";
import type { ReplyContext } from "./reply-context";

export const runReplyAttempt = async (
  provider: ConversationProvider,
  stores: Parameters<typeof buildReplyContext>[0],
  sentText: SentText,
  onText: (text: string) => void,
): Promise<ReplyAttemptOutcome> => {
  const context = buildReplyContext(stores, sentText, new Date());
  const generated = await provider.generateReply(
    { context, onText },
    AbortSignal.timeout(replyAttemptTimeLimitMs),
  );
  if (R.isFailure(generated)) {
    return toFailedOutcome(generated.error);
  }
  const { body, mealIds, corrections, usage } = generated.value;
  const { correctableMeals = [] } = context.structuredValues;
  const planned = planMealCorrections(correctableMeals, corrections);
  return R.isSuccess(planned) && isValidReply(generated.value, context, stores)
    ? {
        result: "succeeded",
        body,
        mealIds,
        mealCorrections: planned.value.corrections,
        answeredMeals: planned.value.answeredMeals,
        usage,
      }
    : { result: "invalid_response", usage };
};

type FailedOutcome = Exclude<ReplyAttemptOutcome, { result: "succeeded" }>;

const toFailedOutcome = (
  error: R.InferFailure<ConversationProvider["generateReply"]>,
): FailedOutcome =>
  match(error)
    .with({ name: "LlmCallError" }, ({ errorType, cause }): FailedOutcome => ({
      result: "provider_error",
      usage: undefined,
      errorType,
      providerError: cause ?? error,
    }))
    .with({ name: "LlmCallBadRequestError" }, ({ errorType, cause }): FailedOutcome => ({
      result: "bad_request",
      usage: undefined,
      errorType,
      providerError: cause ?? error,
    }))
    .with({ name: "LlmCallTimedOutError" }, (): FailedOutcome => ({
      result: "timed_out",
      usage: undefined,
    }))
    .with({ name: "LlmCallInvalidResponseError" }, ({ usage }): FailedOutcome => ({
      result: "invalid_response",
      usage,
    }))
    .exhaustive();

// 指し示せるのは、文脈で ID を付けた食事のうち、作り終えた時点で在る食事だけ（#419 の設計判断 30）
const isValidReply = (
  { body, mealIds }: GeneratedReply,
  context: ReplyContext,
  stores: Pick<RecordKindStores, "meal">,
): boolean => {
  const referable = listReferableMealIds(context);
  return (
    body.trim().length > 0 &&
    new Set(mealIds).size === mealIds.length &&
    mealIds.every((mealId) => referable.has(mealId) && stores.meal.find(mealId) !== undefined)
  );
};
