import type { MealCorrection } from "../../ai-utterance/domain/meal-correction";
import type { LlmAttemptConclusion } from "../../domain/llm-attempt-conclusion";
import type { RecordId } from "../../domain/record-id";
import type { ReplyHaltReason } from "../../sent-text-status/domain/sent-text-status";
import type { ReplyRequest } from "./reply-request";

export type ReplyEvents = {
  request: ReplyRequest;
  halt: { requestId: RecordId; haltedAt: Date; reason: ReplyHaltReason };
  generation: { id: RecordId; requestId: RecordId; startedAt: Date };
  attempt: { id: RecordId; generationId: RecordId; attemptedAt: Date };
  attemptResult: { attemptId: RecordId; endedAt: Date; conclusion: LlmAttemptConclusion };
  utterance: {
    generationId: RecordId;
    body: string;
    mealIds: readonly RecordId[];
    mealCorrections: readonly MealCorrection[];
  };
  abandonment: { generationId: RecordId; abandonedAt: Date };
};
