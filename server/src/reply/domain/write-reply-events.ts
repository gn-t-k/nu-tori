import type { RecordId } from "../../domain/record-id";
import { watchCurrentRecords } from "../../domain/watch-current-records";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import type { SentTextStore } from "../../sent-text/domain/sent-text-store";
import { createSentTextStatusKind } from "../../sent-text-status/domain/create-sent-text-status-kind";
import type { SentTextStatusStore } from "../../sent-text-status/domain/sent-text-status-store";
import type { ReplyEventWriteStore } from "./reply-event-write-store";
import type { ReplyWrites } from "./reply-writes";

// 表で守らない決まり（依頼は会話の文章にだけ、回数切れと生成・返事と作れなかったはどちらか1つ）は #419 の設計判断 34・40
export const writeReplyEvents = <T>(
  stores: {
    sentText: SentTextStore;
    sentTextStatus: SentTextStatusStore;
    replyEventWrite: ReplyEventWriteStore;
  },
  addChange: (change: RecordChangeTarget<"sent_text_status" | "ai_utterance">) => void,
  run: (writes: ReplyWrites) => T,
): T => {
  const statusKind = createSentTextStatusKind(stores.sentText, stores.sentTextStatus);
  const store = stores.replyEventWrite;
  const statuses = watchCurrentRecords(addChange);
  const remember = (sentTextId: RecordId | undefined): void => {
    if (sentTextId === undefined) {
      throw new Error("返事の流れの出来事が、送った文章につながっていない");
    }
    statuses.watch(statusKind, sentTextId);
  };

  const result = run({
    request: (request) => {
      if (stores.sentTextStatus.findClassification(request.sentTextId) !== "conversation") {
        throw new Error(
          `会話と読み分けていない文章に返事の依頼を書こうとした: ${request.sentTextId}`,
        );
      }
      remember(request.sentTextId);
      store.insertRequest(request);
    },
    halt: (halt) => {
      if (store.hasGeneration(halt.requestId)) {
        throw new Error(`生成を始めた依頼を止めようとした: ${halt.requestId}`);
      }
      remember(store.findSentTextIdOfRequest(halt.requestId));
      store.insertHalt(halt);
    },
    beginGeneration: (generation) => {
      if (store.hasHalt(generation.requestId)) {
        throw new Error(`止めた依頼の生成を始めようとした: ${generation.requestId}`);
      }
      remember(store.findSentTextIdOfRequest(generation.requestId));
      store.insertGeneration(generation);
    },
    beginAttempt: (attempt) => {
      store.insertAttempt(attempt);
    },
    recordAttemptResult: (attemptResult) => {
      store.insertAttemptResult(attemptResult);
    },
    reply: (reply) => {
      if (store.hasAbandonment(reply.generationId)) {
        throw new Error(`作れなかった生成に返事を書こうとした: ${reply.generationId}`);
      }
      remember(store.findSentTextIdOfGeneration(reply.generationId));
      store.insertUtterance(reply);
      addChange({ recordType: "ai_utterance", recordId: reply.generationId });
    },
    abandon: (abandonment) => {
      if (store.hasUtterance(abandonment.generationId)) {
        throw new Error(
          `返事を書いた生成を作れなかったにしようとした: ${abandonment.generationId}`,
        );
      }
      remember(store.findSentTextIdOfGeneration(abandonment.generationId));
      store.insertAbandonment(abandonment);
    },
  });

  statuses.addChanges();
  return result;
};
