import type { MealCorrection } from "../../ai-utterance/domain/meal-correction";
import type { RecordId } from "../../domain/record-id";
import type { ReplyAttemptConclusion } from "./reply-attempt";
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
    conclusion: ReplyAttemptConclusion;
  }) => void;
  reply: (reply: {
    generationId: RecordId;
    body: string;
    mealIds: readonly RecordId[];
    mealCorrections: readonly MealCorrection[];
  }) => void;
  abandon: (abandonment: { generationId: RecordId; abandonedAt: Date }) => void;
};
