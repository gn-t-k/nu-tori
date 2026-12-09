import type { RecordId } from "../../domain/record-id";
import { readReplyWatchState, type ReplyWatchState } from "./read-reply-watch-state";
import type { ReplyStreamEvent } from "./reply-stream-event";

export type ReplyWatchChannel = {
  send: (event: ReplyStreamEvent) => void;
  close: () => void;
};

export type ReplyWatchers = ReturnType<typeof createReplyWatchers>;

// 途中の文は記録に残さない（#419 の「返事を作る」の保存するもの）
export const createReplyWatchers = () => {
  const watchers = new Set<Watcher>();
  const partialTexts = new Map<RecordId, string>();

  const apply = (watcher: Watcher, state: Exclude<ReplyWatchState, { type: "absent" }>) => {
    if (state.type === "ended") {
      watchers.delete(watcher);
      watcher.channel.send(state.ending);
      watcher.channel.close();
      return;
    }
    if (state.replyId === undefined || watcher.announcedReplyId !== undefined) {
      return;
    }
    watcher.announcedReplyId = state.replyId;
    watcher.channel.send({ type: "reply_started", replyId: state.replyId });
    const partialText = partialTexts.get(watcher.sentTextId);
    if (partialText !== undefined) {
      watcher.channel.send({ type: "text_delta", text: partialText });
    }
  };

  const watchersOf = (sentTextId: RecordId) =>
    [...watchers].filter((watcher) => watcher.sentTextId === sentTextId);

  return {
    // 今の状態を読んだ直後に呼ぶ（あいだに await を挟まない）。試みの途中なら、ここまでにできた分をまとめて送る。
    watch: (
      sentTextId: RecordId,
      state: Exclude<ReplyWatchState, { type: "absent" }>,
      channel: ReplyWatchChannel,
    ): (() => void) => {
      const watcher: Watcher = { sentTextId, announcedReplyId: undefined, channel };
      watchers.add(watcher);
      apply(watcher, state);
      return () => {
        watchers.delete(watcher);
      };
    },
    refresh: (stores: Parameters<typeof readReplyWatchState>[0]) => {
      for (const watcher of watchers) {
        const state = readReplyWatchState(stores, watcher.sentTextId);
        if (state.type === "absent") {
          watchers.delete(watcher);
          watcher.channel.close();
          continue;
        }
        apply(watcher, state);
      }
    },
    appendText: (sentTextId: RecordId, text: string) => {
      partialTexts.set(sentTextId, (partialTexts.get(sentTextId) ?? "") + text);
      for (const watcher of watchersOf(sentTextId)) {
        watcher.channel.send({ type: "text_delta", text });
      }
    },
    endAttempt: (sentTextId: RecordId, succeeded: boolean) => {
      const streamed = partialTexts.delete(sentTextId);
      if (succeeded || !streamed) {
        return;
      }
      for (const watcher of watchersOf(sentTextId)) {
        watcher.channel.send({ type: "text_discarded" });
      }
    },
  };
};

type Watcher = {
  sentTextId: RecordId;
  announcedReplyId: RecordId | undefined;
  channel: ReplyWatchChannel;
};
