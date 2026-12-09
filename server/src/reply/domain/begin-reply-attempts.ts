import { computeNextAttemptAt } from "../../domain/compute-next-attempt-at";
import { findEarliest } from "../../domain/find-earliest";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { UsageEvent } from "../../domain/usage-event";
import { isSubscriptionExpired } from "../../subscription-status/domain/is-subscription-expired";
import { readSubscriptionStatus } from "../../subscription-status/domain/read-subscription-status";
import type { SubscriptionStatus } from "../../subscription-status/domain/subscription-status";
import { computeReplyGenerationEndedEvent } from "./compute-reply-generation-ended-event";
import { maximumDailyReplyGenerations } from "./maximum-daily-reply-generations";
import { maximumReplyAttempts } from "./maximum-reply-attempts";
import { replyAttemptTimeLimitMs } from "./reply-attempt-time-limit-ms";
import type { ReplyGenerationOrigin } from "./reply-store";

export type BegunReplyAttempt = ReplyGenerationOrigin & { attemptId: RecordId };

export const beginReplyAttempts = (
  writeRecordChanges: RecordChangeWriter,
  stores: Pick<RecordKindStores, "reply" | "subscriptionStatus">,
  now: Date,
): { attempts: BegunReplyAttempt[]; usageEvents: UsageEvent[] } =>
  writeRecordChanges(({ reply: writes }) => {
    const attempts: BegunReplyAttempt[] = [];
    const usageEvents: UsageEvent[] = [];
    const beginAttempt = (origin: ReplyGenerationOrigin) => {
      const attemptId = generateRecordId();
      writes.beginAttempt({ id: attemptId, generationId: origin.generationId, attemptedAt: now });
      attempts.push({ ...origin, attemptId });
    };

    const { waitingRequests, continuingGenerations } = findReplyJobs(stores);
    let subscriptionStatus: SubscriptionStatus | undefined;
    for (const { requestId, sentText, countedOn, requestedAt, dueAt } of waitingRequests) {
      if (dueAt.getTime() > now.getTime()) {
        continue;
      }
      subscriptionStatus ??= readSubscriptionStatus(stores.subscriptionStatus);
      if (isSubscriptionExpired(subscriptionStatus, { countedOn, at: now })) {
        writes.halt({ requestId, haltedAt: now, reason: "subscription_expired" });
        usageEvents.push({ name: "reply_request_halted", reason: "subscription_expired" });
        continue;
      }
      if (stores.reply.countGenerationsCountedOn(countedOn) >= maximumDailyReplyGenerations) {
        writes.halt({ requestId, haltedAt: now, reason: "daily_limit" });
        usageEvents.push({ name: "reply_request_halted", reason: "daily_limit" });
        continue;
      }
      const generationId = generateRecordId();
      writes.beginGeneration({ id: generationId, requestId, startedAt: now });
      beginAttempt({ generationId, sentText, requestedAt });
    }

    for (const { attempts: previous, dueAt, ...origin } of continuingGenerations) {
      if (dueAt.getTime() > now.getTime()) {
        continue;
      }
      if (previous.length < maximumReplyAttempts) {
        beginAttempt(origin);
        continue;
      }
      writes.abandon({ generationId: origin.generationId, abandonedAt: now });
      usageEvents.push(
        computeReplyGenerationEndedEvent({
          final: { status: "failed" },
          attempts: previous,
          requestedAt: origin.requestedAt,
          endedAt: now,
        }),
      );
    }
    return {
      attempts: attempts.toSorted(
        (a, b) =>
          a.sentText.sentAt.getTime() - b.sentText.sentAt.getTime() ||
          a.sentText.id.localeCompare(b.sentText.id),
      ),
      usageEvents,
    };
  });

export const computeNextReplyJobAt = (
  stores: Pick<RecordKindStores, "reply">,
): Date | undefined => {
  const { waitingRequests, continuingGenerations } = findReplyJobs(stores);
  return findEarliest([...waitingRequests, ...continuingGenerations].map(({ dueAt }) => dueAt));
};

const findReplyJobs = (stores: Pick<RecordKindStores, "reply">) => ({
  waitingRequests: stores.reply
    .findWaitingRequests()
    .map((request) => ({ ...request, dueAt: request.requestedAt })),
  continuingGenerations: stores.reply.findContinuingGenerations().map((generation) => ({
    ...generation,
    dueAt: computeNextAttemptAt(generation.attempts, replyAttemptTimeLimitMs),
  })),
});
