import type { RecordId } from "../../domain/record-id";
import type {
  ReplyFailureReason,
  ReplyHaltReason,
} from "../../sent-text-status/domain/sent-text-status";

export type ReplyStreamEvent =
  | { type: "reply_started"; replyId: RecordId }
  | { type: "text_delta"; text: string }
  | { type: "text_discarded" }
  | ReplyStreamEnding;

export type ReplyStreamEnding =
  | { type: "replied"; replyId: RecordId }
  | { type: "classified_as_meal" }
  | { type: "reply_halted"; reason: ReplyHaltReason }
  | { type: "reply_failed"; failureReason: ReplyFailureReason };
