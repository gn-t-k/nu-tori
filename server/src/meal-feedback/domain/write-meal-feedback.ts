import { isDeepStrictEqual } from "node:util";
import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { DecidedWriting } from "./decide-meal-feedbacks";
import type { MealFeedbackOutcome } from "./meal-feedback-outcome";
import type { MealFeedbackProvider } from "./meal-feedback-provider";
import { readMealFeedbackSource } from "./read-meal-feedback-source";

export const writeMealFeedback = async (
  writeRecordChanges: RecordChangeWriter,
  stores: Pick<RecordKindStores, "accountSettings"> & Parameters<typeof readMealFeedbackSource>[0],
  provider: MealFeedbackProvider,
  writing: DecidedWriting,
  signal: AbortSignal,
): Promise<MealFeedbackOutcome> => {
  const written = await provider.writeFeedback(writing.request, signal);
  if (R.isFailure(written)) {
    return toFailedOutcome(written.error);
  }
  const { usage } = written.value;
  const body = written.value.body.trim();
  if (body === "" || body.length > maximumBodyLength) {
    return { result: "invalid_response", usage };
  }
  return { result: recordFeedback(writeRecordChanges, stores, writing, body), usage };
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

// 呼んでいる間に、食事を直したり消したり、オフにしたりできる
const recordFeedback = (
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
