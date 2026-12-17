import type { SentTextClassification } from "../../sent-text/domain/sent-text-classification";

// 行を持たず、読み分けと返事の流れの出来事から出す（#419 の「同期」）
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
