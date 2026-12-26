import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { MealFeedbackOutcome } from "./meal-feedback-outcome";
import type { MealFeedbackProvider } from "./meal-feedback-provider";
import type { MealFeedbackRequest } from "./meal-feedback-request";

export const writeMealFeedback = async (
  writeRecordChanges: RecordChangeWriter,
  stores: Pick<RecordKindStores, "accountSettings" | "meal" | "mealFeedback">,
  provider: MealFeedbackProvider,
  { mealId, request }: { mealId: RecordId; request: MealFeedbackRequest },
  signal: AbortSignal,
): Promise<MealFeedbackOutcome> => {
  const written = await provider.writeFeedback(request, signal);
  if (R.isFailure(written)) {
    return toFailedOutcome(written.error);
  }
  const { usage } = written.value;
  const body = written.value.body.trim();
  if (body === "" || body.length > maximumBodyLength) {
    return { result: "invalid_response", usage };
  }
  return { result: recordFeedback(writeRecordChanges, stores, { mealId, body }), usage };
};

const maximumBodyLength = 120;

const toFailedOutcome = (
  error: R.InferFailure<MealFeedbackProvider["writeFeedback"]>,
): MealFeedbackOutcome =>
  match(error)
    .returnType<MealFeedbackOutcome>()
    .with({ name: "LlmCallError" }, ({ errorType, cause }) => ({
      result: "provider_error",
      errorType,
      providerError: cause ?? error,
    }))
    .with({ name: "LlmCallBadRequestError" }, ({ errorType, cause }) => ({
      result: "bad_request",
      errorType,
      providerError: cause ?? error,
    }))
    .with({ name: "LlmCallTimedOutError" }, () => ({ result: "timed_out" }))
    .with({ name: "LlmCallInvalidResponseError" }, ({ usage }) => ({
      result: "invalid_response",
      usage: { type: "uncached", inputTokens: usage.inputTokens, outputTokens: usage.outputTokens },
    }))
    .exhaustive();

// 呼んでいる間に、食事を消したりオフにしたりできる
const recordFeedback = (
  writeRecordChanges: RecordChangeWriter,
  stores: Parameters<typeof writeMealFeedback>[1],
  { mealId, body }: { mealId: RecordId; body: string },
): "written" | "meal_deleted" | "turned_off" =>
  writeRecordChanges(({ addChange }) => {
    if (stores.meal.find(mealId) === undefined) {
      return "meal_deleted";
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
