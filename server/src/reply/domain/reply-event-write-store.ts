import type { RecordId } from "../../domain/record-id";
import type { ReplyEvents } from "./reply-events";

export type ReplyEventWriteStore = {
  insertRequest: (request: ReplyEvents["request"]) => void;
  insertHalt: (halt: ReplyEvents["halt"]) => void;
  insertGeneration: (generation: ReplyEvents["generation"]) => void;
  insertAttempt: (attempt: ReplyEvents["attempt"]) => void;
  insertAttemptResult: (attemptResult: ReplyEvents["attemptResult"]) => void;
  insertUtterance: (utterance: ReplyEvents["utterance"]) => void;
  insertAbandonment: (abandonment: ReplyEvents["abandonment"]) => void;
  findSentTextIdOfRequest: (requestId: RecordId) => RecordId | undefined;
  findSentTextIdOfGeneration: (generationId: RecordId) => RecordId | undefined;
  hasGeneration: (requestId: RecordId) => boolean;
  hasHalt: (requestId: RecordId) => boolean;
  hasUtterance: (generationId: RecordId) => boolean;
  hasAbandonment: (generationId: RecordId) => boolean;
};
