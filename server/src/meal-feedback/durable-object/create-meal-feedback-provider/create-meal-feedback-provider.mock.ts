import { R } from "@praha/byethrow";
import { vi } from "vitest";
import type { MealFeedbackProvider } from "../../domain/meal-feedback-provider";
import * as module from "./index";

type WriteFeedback = MealFeedbackProvider["writeFeedback"];

export const mockCreateMealFeedbackProviderOk = (
  overrides?: Partial<{ body: string; beforeReply: () => Promise<unknown> }>,
) => {
  const writeFeedback = vi.fn<WriteFeedback>(async () => {
    await overrides?.beforeReply?.();
    return R.succeed({
      body: overrides?.body ?? "たんぱく質がしっかりとれた食事でした。",
      usage: { type: "uncached", inputTokens: 900, outputTokens: 60 },
    });
  });
  vi.spyOn(module, "createMealFeedbackProvider").mockReturnValue({ writeFeedback });
  return writeFeedback;
};

export const mockCreateMealFeedbackProviderError = (error: R.InferFailure<WriteFeedback>) => {
  const writeFeedback = vi.fn<WriteFeedback>(async () => R.fail(error));
  vi.spyOn(module, "createMealFeedbackProvider").mockReturnValue({ writeFeedback });
  return writeFeedback;
};
