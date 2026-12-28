import { flush } from "@sentry/cloudflare";
import { reportException } from "../observability/report-exception";

export type BackgroundRunner<Key> = {
  isRunning: (key: Key) => boolean;
  start: (key: Key, work: () => Promise<void>) => void;
};

export const createBackgroundRunner = <Key>(
  ctx: DurableObjectState,
  maximumRunning: number,
): BackgroundRunner<Key> => {
  const running = new Set<Key>();
  return {
    isRunning: (key) => running.has(key),
    start: (key, work) => {
      if (running.has(key) || running.size >= maximumRunning) return;
      const working = work();
      running.add(key);
      ctx.waitUntil(
        working
          .catch((error: unknown) => reportException("裏の作業の途中で落ちた", error))
          .finally(() => running.delete(key))
          .then(() => flush(flushTimeLimitMs)),
      );
    },
  };
};

const flushTimeLimitMs = 2000;
