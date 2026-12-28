import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { UsageEvent } from "../../domain/usage-event";
import type { BegunReplyAttempt } from "./begin-reply-attempts";
import { computeReplyGenerationEndedEvent } from "./compute-reply-generation-ended-event";
import { concludeReplyAttempt } from "./conclude-reply-attempt";
import { maximumReplyAttempts } from "./maximum-reply-attempts";
import { findProviderErrorType } from "./reply-attempt";
import type { ReplyAttemptOutcome } from "./reply-attempt-outcome";

export const recordReplyAttemptOutcome = (
  writeRecordChanges: RecordChangeWriter,
  stores: Pick<RecordKindStores, "reply">,
  attempt: BegunReplyAttempt,
  outcome: ReplyAttemptOutcome,
  endedAt: Date,
): UsageEvent[] =>
  writeRecordChanges(({ reply: writes }) => {
    const { generationId } = attempt;
    const { conclusion } = concludeReplyAttempt(outcome);
    writes.recordAttemptResult({ attemptId: attempt.attemptId, endedAt, conclusion });
    const attemptEnded: UsageEvent = {
      name: "reply_attempt_ended",
      result: outcome.result,
      usage: outcome.usage,
      providerErrorType: findProviderErrorType(conclusion),
    };
    if (stores.reply.hasEnded(generationId)) {
      return [attemptEnded];
    }
    const attempts = stores.reply.findAttempts(generationId);
    const ended = { attempts, requestedAt: attempt.requestedAt, endedAt };
    if (outcome.result === "succeeded") {
      writes.reply({
        generationId,
        body: outcome.body,
        mealIds: outcome.mealIds,
        mealCorrections: outcome.mealCorrections,
      });
      return [
        attemptEnded,
        computeReplyGenerationEndedEvent({
          ...ended,
          final: { status: "replied", referencedMealCount: outcome.mealIds.length },
        }),
      ];
    }
    if (outcome.result === "bad_request" || attempts.length >= maximumReplyAttempts) {
      writes.abandon({ generationId, abandonedAt: endedAt });
      return [
        attemptEnded,
        computeReplyGenerationEndedEvent({ ...ended, final: { status: "failed" } }),
      ];
    }
    return [attemptEnded];
  });
