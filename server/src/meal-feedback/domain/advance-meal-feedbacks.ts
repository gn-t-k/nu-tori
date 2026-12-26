import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { UsageEvent } from "../../domain/usage-event";
import { decideMealFeedbacks } from "./decide-meal-feedbacks";
import type { MealFeedbackOutcome } from "./meal-feedback-outcome";
import type { MealFeedbackProvider } from "./meal-feedback-provider";
import { writeMealFeedback } from "./write-meal-feedback";

const timeLimitMs = 20_000;

// 頼まれていない文なので、失敗しても試み直さず、後ろの仕事も止めない。遅れて出すより出さないほうがよい
export const advanceMealFeedbacks = async (
  writeRecordChanges: RecordChangeWriter,
  stores: Parameters<typeof decideMealFeedbacks>[1] & Parameters<typeof writeMealFeedback>[1],
  provider: MealFeedbackProvider,
  now: Date,
): Promise<{
  usageEvents: UsageEvent[];
  mealFeedbacks: MealFeedbackReport[];
  // 本文を観測に足さない（docs/agents/server-llm.md、ADR-0017）
  providerErrors: unknown[];
}> => {
  const { writings, errors } = decideMealFeedbacks(writeRecordChanges, stores, now);
  const signal = AbortSignal.timeout(timeLimitMs);
  const settled = await Promise.allSettled(
    writings.map((writing) =>
      writeMealFeedback(writeRecordChanges, stores, provider, writing, signal),
    ),
  );
  const outcomes = settled.flatMap((written) =>
    written.status === "fulfilled" ? [written.value] : [],
  );
  return {
    usageEvents: outcomes.map((outcome) => ({
      name: "meal_feedback_ended",
      result: outcome.result,
      usage: "usage" in outcome ? outcome.usage : undefined,
      providerErrorType: "errorType" in outcome ? outcome.errorType : undefined,
    })),
    mealFeedbacks: outcomes.map((outcome) => ({
      result: outcome.result,
      errorType: "errorType" in outcome ? outcome.errorType : undefined,
    })),
    providerErrors: [
      ...errors,
      ...settled.flatMap((written) => (written.status === "rejected" ? [written.reason] : [])),
      ...outcomes.flatMap((outcome) => ("providerError" in outcome ? [outcome.providerError] : [])),
    ],
  };
};

type MealFeedbackReport = {
  result: MealFeedbackOutcome["result"];
  errorType: string | undefined;
};
