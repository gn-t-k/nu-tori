import type { MealCorrection } from "../../ai-utterance/domain/meal-correction";
import type { LlmAttemptConclusion } from "../../domain/llm-attempt-conclusion";
import type { RecordId } from "../../domain/record-id";
import type { ReplyHaltReason } from "../../sent-text-status/domain/sent-text-status";
import type { ReplyRequest } from "./reply-request";

export type ReplyEventWriteStore = {
  insertRequest: (request: ReplyRequest) => void;
  insertHalt: (halt: { requestId: RecordId; haltedAt: Date; reason: ReplyHaltReason }) => void;
  insertGeneration: (generation: { id: RecordId; requestId: RecordId; startedAt: Date }) => void;
  insertAttempt: (attempt: { id: RecordId; generationId: RecordId; attemptedAt: Date }) => void;
  insertAttemptResult: (attemptResult: {
    attemptId: RecordId;
    endedAt: Date;
    conclusion: LlmAttemptConclusion;
  }) => void;
  insertUtterance: (utterance: {
    generationId: RecordId;
    body: string;
    mealIds: readonly RecordId[];
    mealCorrections: readonly MealCorrection[];
  }) => void;
  insertAbandonment: (abandonment: { generationId: RecordId; abandonedAt: Date }) => void;
  findSentTextIdOfRequest: (requestId: RecordId) => RecordId | undefined;
  findSentTextIdOfGeneration: (generationId: RecordId) => RecordId | undefined;
  hasGeneration: (requestId: RecordId) => boolean;
  hasHalt: (requestId: RecordId) => boolean;
  hasUtterance: (generationId: RecordId) => boolean;
  hasAbandonment: (generationId: RecordId) => boolean;
};
