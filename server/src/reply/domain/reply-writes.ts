import type { MealCorrection } from "../../ai-utterance/domain/meal-correction";
import type { LlmAttemptConclusion } from "../../domain/llm-attempt-conclusion";
import type { RecordId } from "../../domain/record-id";
import type { ReplyHaltReason } from "../../sent-text-status/domain/sent-text-status";
import type { ReplyRequest } from "./reply-request";

export type ReplyWrites = {
  request: (request: ReplyRequest) => void;
  halt: (halt: { requestId: RecordId; haltedAt: Date; reason: ReplyHaltReason }) => void;
  beginGeneration: (generation: { id: RecordId; requestId: RecordId; startedAt: Date }) => void;
  beginAttempt: (attempt: { id: RecordId; generationId: RecordId; attemptedAt: Date }) => void;
  recordAttemptResult: (attemptResult: {
    attemptId: RecordId;
    endedAt: Date;
    conclusion: LlmAttemptConclusion;
  }) => void;
  reply: (reply: {
    generationId: RecordId;
    body: string;
    mealIds: readonly RecordId[];
    mealCorrections: readonly MealCorrection[];
  }) => void;
  abandon: (abandonment: { generationId: RecordId; abandonedAt: Date }) => void;
};
