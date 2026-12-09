import type { SentTextClassification } from "../../sent-text/domain/sent-text-classification";

export type SentTextStatus = {
  classification: "pending" | SentTextClassification;
  reply: SentTextReplyStatus;
};

export type SentTextReplyStatus =
  | { type: "none" }
  | { type: "awaiting" }
  | { type: "replied" }
  | { type: "halted"; reason: ReplyHaltReason }
  | { type: "failed"; reason: ReplyFailureReason };

export type ReplyHaltReason = "daily_limit" | "subscription_expired";

export type ReplyFailureReason = "retries_exhausted" | "bad_request";
