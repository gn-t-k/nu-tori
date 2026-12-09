import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { UsageEvent } from "../../domain/usage-event";
import { type BegunReplyAttempt, beginReplyAttempts } from "./begin-reply-attempts";
import { concludeReplyAttempt } from "./conclude-reply-attempt";
import type { ReplyWatchers } from "./create-reply-watchers";
import type { ConversationProvider } from "./conversation-provider";
import { recordReplyAttemptOutcome } from "./record-reply-attempt-outcome";
import type { ReplyAttemptConclusion } from "./reply-attempt";
import type { ReplyAttemptOutcome } from "./reply-attempt-outcome";
import { runReplyAttempt } from "./run-reply-attempt";

// armAlarm は試みを書いたあと、呼ぶ前に呼ぶ。呼び出し中に Durable Object が止まっても、次に試みる時刻にアラームが動くため
export const advanceReplies = async (
  writeRecordChanges: RecordChangeWriter,
  stores: ReplyAdvanceStores,
  deps: { provider: ConversationProvider; armAlarm: () => Promise<void>; watchers: ReplyWatchers },
  now: Date,
): Promise<{
  usageEvents: UsageEvent[];
  attempts: ReplyAttemptReport[];
  providerErrors: unknown[];
  stoppedError: unknown;
}> => {
  const begun = beginReplyAttempts(writeRecordChanges, stores, now);
  deps.watchers.refresh(stores);
  if (begun.attempts.length > 0) {
    await deps.armAlarm();
  }
  const usageEvents = [...begun.usageEvents];
  const attempts: ReplyAttemptReport[] = [];
  const providerErrors: unknown[] = [];
  let stoppedError: unknown = undefined;
  for (const attempt of begun.attempts) {
    const sentTextId = attempt.sentText.id;
    try {
      const outcome = await runReplyAttempt(deps.provider, stores, attempt.sentText, (text) =>
        deps.watchers.appendText(sentTextId, text),
      );
      const ended = endReplyAttempt(writeRecordChanges, stores, deps.watchers, attempt, outcome);
      usageEvents.push(...ended.usageEvents);
      attempts.push(ended.conclusion);
      providerErrors.push(...ended.providerErrors);
    } catch (error) {
      deps.watchers.endAttempt(sentTextId, false);
      attempts.push({ result: undefined });
      stoppedError ??= error;
    }
  }
  return {
    usageEvents,
    attempts,
    providerErrors,
    stoppedError,
  };
};

type ReplyAdvanceStores = Pick<RecordKindStores, "reply" | "subscriptionStatus"> &
  Parameters<typeof runReplyAttempt>[1] &
  Parameters<ReplyWatchers["refresh"]>[0];

type ReplyAttemptReport = ReplyAttemptConclusion | { result: undefined };

const endReplyAttempt = (
  writeRecordChanges: RecordChangeWriter,
  stores: ReplyAdvanceStores,
  watchers: ReplyWatchers,
  attempt: BegunReplyAttempt,
  outcome: ReplyAttemptOutcome,
): ReturnType<typeof concludeReplyAttempt> & { usageEvents: UsageEvent[] } => {
  watchers.endAttempt(attempt.sentText.id, outcome.result === "succeeded");
  const usageEvents = recordReplyAttemptOutcome(
    writeRecordChanges,
    stores,
    attempt,
    outcome,
    new Date(),
  );
  watchers.refresh(stores);
  return { ...concludeReplyAttempt(outcome), usageEvents };
};
