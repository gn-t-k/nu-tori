import type { RecordId } from "../../domain/record-id";
import type { SentTextClassification } from "../../sent-text/domain/sent-text-classification";
import type { LlmAttemptConclusion } from "../../domain/llm-attempt-conclusion";
import type { ReplyHaltReason } from "./sent-text-status";

export type SentTextStatusStore = {
  findClassification: (sentTextId: RecordId) => SentTextClassification | undefined;
  findReplyRequestProgresses: (sentTextId: RecordId) => ReplyRequestProgress[];
};

export type ReplyRequestProgress =
  | { progress: "waiting" | "generating" | "replied" }
  | { progress: "halted"; endedAt: Date; reason: ReplyHaltReason }
  | {
      progress: "abandoned";
      endedAt: Date;
      lastAttemptResult: LlmAttemptConclusion["result"] | undefined;
    };
