import { concludeLlmAttempt } from "../../domain/conclude-llm-attempt";
import type { LlmAttemptConclusion } from "../../domain/llm-attempt-conclusion";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { UsageEvent } from "../../domain/usage-event";
import type { MealPhotoArchive } from "../../meal/domain/meal-photo-archive";
import { type BegunReplyAttempt, beginReplyAttempts } from "./begin-reply-attempts";
import type { ReplyWatchers } from "./create-reply-watchers";
import type { ConversationProvider } from "./conversation-provider";
import type { ListShopMenu } from "./list-shop-menu";
import { recordReplyAttemptOutcome } from "./record-reply-attempt-outcome";
import type { ReplyAttemptOutcome } from "./reply-attempt-outcome";
import { runReplyAttempt } from "./run-reply-attempt";

// armAlarm は試みを書いたあと、呼ぶ前に呼ぶ。呼び出し中に Durable Object が止まっても、次に試みる時刻にアラームが動くため
export const advanceReplies = async (
  writeRecordChanges: RecordChangeWriter,
  stores: RecordKindStores,
  deps: {
    provider: ConversationProvider;
    listShopMenu: ListShopMenu | undefined;
    archive: MealPhotoArchive;
    armAlarm: () => Promise<void>;
    watchers: ReplyWatchers;
  },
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
      const outcome = await runReplyAttempt(deps, stores, attempt.sentText, (text) =>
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

type ReplyAttemptReport = LlmAttemptConclusion | { result: undefined };

const endReplyAttempt = (
  writeRecordChanges: RecordChangeWriter,
  stores: RecordKindStores,
  watchers: ReplyWatchers,
  attempt: BegunReplyAttempt,
  outcome: ReplyAttemptOutcome,
): ReturnType<typeof concludeLlmAttempt> & { usageEvents: UsageEvent[] } => {
  const { recordedOutcome, usageEvents } = recordReplyAttemptOutcome(
    writeRecordChanges,
    stores,
    attempt,
    outcome,
    new Date(),
  );
  watchers.endAttempt(attempt.sentText.id, recordedOutcome.result === "succeeded");
  watchers.refresh(stores);
  return { ...concludeLlmAttempt(recordedOutcome), usageEvents };
};
