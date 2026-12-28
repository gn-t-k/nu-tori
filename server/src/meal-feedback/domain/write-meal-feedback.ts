import { isDeepStrictEqual } from "node:util";
import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import { LlmCallInvalidResponseError } from "../../domain/llm-call-invalid-response-error";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { TokenUsage } from "../../domain/token-usage";
import type { DecidedWriting } from "./decide-meal-feedbacks";
import type { MealFeedbackOutcome } from "./meal-feedback-outcome";
import type { MealFeedbackProvider } from "./meal-feedback-provider";
import type { MealFeedbackRequest } from "./meal-feedback-request";
import { readMealFeedbackSource } from "./read-meal-feedback-source";

export const writeMealFeedback = async (
  writeRecordChanges: RecordChangeWriter,
  stores: Pick<RecordKindStores, "accountSettings"> & Parameters<typeof readMealFeedbackSource>[0],
  provider: MealFeedbackProvider,
  writing: DecidedWriting,
  signal: AbortSignal,
): Promise<MealFeedbackOutcome> => {
  const { written, usage } = await writeBody(provider, writing.request, signal);
  return {
    ...(R.isFailure(written)
      ? toFailedOutcome(written.error)
      : {
          result: recordFeedbackIfUnchanged(
            writeRecordChanges,
            stores,
            writing,
            written.value.body,
          ),
        }),
    usage,
  };
};

const writeBody = async (
  provider: MealFeedbackProvider,
  request: MealFeedbackRequest,
  signal: AbortSignal,
) => {
  const first = await tryWriteBody(provider, request, signal);
  if (!canRewrite(first)) {
    return { written: first, usage: sumUsages([readUsage(first)]) };
  }
  const second = await tryWriteBody(provider, request, signal);
  return { written: second, usage: sumUsages([readUsage(first), readUsage(second)]) };
};

const maximumBodyLength = 200;

const tryWriteBody = (
  provider: MealFeedbackProvider,
  request: MealFeedbackRequest,
  signal: AbortSignal,
) =>
  R.pipe(
    provider.writeFeedback(request, signal),
    R.map(({ body, usage }) => ({ body: body.trim(), usage })),
    R.andThen(({ body, usage }) =>
      body === "" || Array.from(body).length > maximumBodyLength
        ? R.fail(new LlmCallInvalidResponseError({ usage }))
        : R.succeed({ body, usage }),
    ),
  );

type WrittenBody = Awaited<ReturnType<typeof tryWriteBody>>;

// 要求の形の誤りは書き直しても直らず、時間切れのあとには時間が残っていない
const canRewrite = (written: WrittenBody): boolean =>
  R.isFailure(written) &&
  match(written.error.name)
    .with("LlmCallError", "LlmCallInvalidResponseError", () => true)
    .with("LlmCallBadRequestError", "LlmCallTimedOutError", () => false)
    .exhaustive();

const readUsage = (written: WrittenBody): LlmCallInvalidResponseError["usage"] | undefined => {
  if (R.isSuccess(written)) {
    return written.value.usage;
  }
  return written.error.name === "LlmCallInvalidResponseError" ? written.error.usage : undefined;
};

const sumUsages = (
  usages: readonly (LlmCallInvalidResponseError["usage"] | undefined)[],
): TokenUsage | undefined => {
  const known = usages.filter((usage) => usage !== undefined);
  return known.length === 0
    ? undefined
    : {
        type: "uncached",
        inputTokens: known.reduce((sum, { inputTokens }) => sum + inputTokens, 0),
        outputTokens: known.reduce((sum, { outputTokens }) => sum + outputTokens, 0),
      };
};

const toFailedOutcome = (error: R.InferFailure<WrittenBody>) =>
  match(error)
    .with({ name: "LlmCallError" }, ({ errorType, cause }) => ({
      result: "provider_error" as const,
      errorType,
      providerError: cause ?? error,
    }))
    .with({ name: "LlmCallBadRequestError" }, ({ errorType, cause }) => ({
      result: "bad_request" as const,
      errorType,
      providerError: cause ?? error,
    }))
    .with({ name: "LlmCallTimedOutError" }, () => ({ result: "timed_out" as const }))
    .with({ name: "LlmCallInvalidResponseError" }, () => ({ result: "invalid_response" as const }))
    .exhaustive();

const recordFeedbackIfUnchanged = (
  writeRecordChanges: RecordChangeWriter,
  stores: Parameters<typeof writeMealFeedback>[1],
  { source, decidedAt }: DecidedWriting,
  body: string,
): "written" | "meal_deleted" | "records_changed" | "turned_off" =>
  writeRecordChanges(({ addChange }) => {
    const { mealId } = source;
    const meal = stores.meal.find(mealId);
    if (meal === undefined) {
      return "meal_deleted";
    }
    const { meals, dailyGuide } = readMealFeedbackSource(stores, meal, decidedAt);
    if (
      !isDeepStrictEqual(
        { meals, dailyGuide },
        { meals: source.meals, dailyGuide: source.dailyGuide },
      )
    ) {
      return "records_changed";
    }
    const showsMealFeedback = stores.accountSettings.find()?.showsMealFeedback;
    if (showsMealFeedback === false) {
      return "turned_off";
    }
    const now = new Date();
    stores.mealFeedback.insertFeedback({ mealId, body, writtenAt: now });
    if (showsMealFeedback === undefined && !stores.mealFeedback.hasSettingQuestion()) {
      stores.mealFeedback.insertSettingQuestion({ mealId, askedAt: now });
    }
    addChange({ recordType: "meal_feedback", recordId: mealId });
    return "written";
  });
