import type { RecordId } from "../../domain/record-id";
import type { SentTextClassification } from "../../sent-text/domain/sent-text-classification";
import type { ReplyAttemptConclusion } from "../../reply/domain/reply-attempt";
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
      lastAttemptResult: ReplyAttemptConclusion["result"] | undefined;
    };
