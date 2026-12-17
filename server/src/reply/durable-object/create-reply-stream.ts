import type { RecordId } from "../../domain/record-id";
import type { ReplyWatchers } from "../domain/create-reply-watchers";
import { readReplyWatchState } from "../domain/read-reply-watch-state";
import type { ReplyStreamEvent } from "../domain/reply-stream-event";

// 出来事ごとに `data: <JSON>` の SSE のかたまりにして流す（RPC で返せるのはバイトの流れだけなので、Durable Object の中で SSE にし、受け口の Worker はそのまま text/event-stream で返す。#69 で確かめた形）。
export const createReplyStream = (
  watchers: ReplyWatchers,
  stores: Parameters<typeof readReplyWatchState>[0],
  sentTextId: RecordId,
): ReadableStream<Uint8Array> | undefined => {
  const state = readReplyWatchState(stores, sentTextId);
  if (state.type === "absent") {
    return undefined;
  }
  const encoder = new TextEncoder();
  let unwatch: (() => void) | undefined = undefined;
  return new ReadableStream<Uint8Array>({
    start: (controller) => {
      unwatch = watchers.watch(sentTextId, state, {
        send: (event: ReplyStreamEvent) => {
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
          } catch {
            unwatch?.();
          }
        },
        close: () => {
          try {
            controller.close();
          } catch {
            unwatch?.();
          }
        },
      });
    },
    cancel: () => {
      unwatch?.();
    },
  });
};
