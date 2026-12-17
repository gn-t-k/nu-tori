import { match } from "ts-pattern";
import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { computeSentTextReplyStatus } from "../../sent-text-status/domain/compute-sent-text-reply-status";
import type { ReplyStreamEnding } from "./reply-stream-event";

export type ReplyWatchState =
  | { type: "absent" }
  | { type: "waiting"; replyId: RecordId | undefined }
  | { type: "ended"; ending: ReplyStreamEnding };

export const readReplyWatchState = (
  stores: Pick<RecordKindStores, "sentText" | "sentTextStatus" | "reply" | "aiUtterance">,
  sentTextId: RecordId,
): ReplyWatchState => {
  if (stores.sentText.find(sentTextId) === undefined) {
    return { type: "absent" };
  }
  return match(
    computeSentTextReplyStatus(stores.sentTextStatus.findReplyRequestProgresses(sentTextId)),
  )
    .returnType<ReplyWatchState>()
    .with({ type: "awaiting" }, () => ({
      type: "waiting",
      replyId: stores.reply.findContinuingGenerationId(sentTextId),
    }))
    .with({ type: "replied" }, () => {
      const utterance = stores.aiUtterance.findOfSentText(sentTextId);
      if (utterance === undefined) {
        throw new Error("返事ありの文章に、返事が無い");
      }
      return { type: "ended", ending: { type: "replied", replyId: utterance.id } };
    })
    .with({ type: "halted" }, ({ reason }) => ({
      type: "ended",
      ending: { type: "reply_halted", reason },
    }))
    .with({ type: "failed" }, ({ reason }) => ({
      type: "ended",
      ending: { type: "reply_failed", failureReason: reason },
    }))
    .with({ type: "none" }, () =>
      stores.sentTextStatus.findClassification(sentTextId) === "meal"
        ? { type: "ended", ending: { type: "classified_as_meal" } }
        : { type: "waiting", replyId: undefined },
    )
    .exhaustive();
};
