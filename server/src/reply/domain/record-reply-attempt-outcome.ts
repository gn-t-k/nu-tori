import { R } from "@praha/byethrow";
import type { CorrectedDishSnapshot } from "../../ai-utterance/domain/corrected-dish-snapshot";
import { concludeLlmAttempt } from "../../domain/conclude-llm-attempt";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordChangeWrites } from "../../domain/record-change-writes";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { UsageEvent } from "../../domain/usage-event";
import { applyReplyMealWrites } from "./apply-reply-meal-writes";
import type { BegunReplyAttempt } from "./begin-reply-attempts";
import { computeReplyGenerationEndedEvent } from "./compute-reply-generation-ended-event";
import { maximumReplyAttempts } from "./maximum-reply-attempts";
import type { ReplyAttemptOutcome } from "./reply-attempt-outcome";

export const recordReplyAttemptOutcome = (
  writeRecordChanges: RecordChangeWriter,
  stores: RecordKindStores,
  attempt: BegunReplyAttempt,
  generated: ReplyAttemptOutcome,
  endedAt: Date,
): { recordedOutcome: ReplyAttemptOutcome; usageEvents: UsageEvent[] } =>
  writeRecordChanges(({ reply: writes, appendSyncWrites }) => {
    const { generationId } = attempt;
    const hasEnded = stores.reply.hasEnded(generationId);
    const { outcome, applied } = hasEnded
      ? { outcome: generated, applied: nothingApplied }
      : applyMealWrites(appendSyncWrites, stores, attempt, generated, endedAt);
    const { conclusion } = concludeLlmAttempt(outcome);
    writes.recordAttemptResult({ attemptId: attempt.attemptId, endedAt, conclusion });
    const attemptEnded: UsageEvent = {
      name: "reply_attempt_ended",
      result: outcome.result,
      usage: outcome.usage,
      providerErrorType: "errorType" in outcome ? outcome.errorType : undefined,
    };
    if (hasEnded) {
      return { recordedOutcome: outcome, usageEvents: [attemptEnded] };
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
      for (const snapshot of applied.snapshots) {
        stores.correctedDishSnapshot.insert(generationId, snapshot);
      }
      return {
        recordedOutcome: outcome,
        usageEvents: [
          ...applied.usageEvents,
          attemptEnded,
          computeReplyGenerationEndedEvent({
            ...ended,
            final: { status: "replied", referencedMealCount: outcome.mealIds.length },
          }),
        ],
      };
    }
    if (outcome.result === "bad_request" || attempts.length >= maximumReplyAttempts) {
      writes.abandon({ generationId, abandonedAt: endedAt });
      return {
        recordedOutcome: outcome,
        usageEvents: [
          attemptEnded,
          computeReplyGenerationEndedEvent({ ...ended, final: { status: "failed" } }),
        ],
      };
    }
    return { recordedOutcome: outcome, usageEvents: [attemptEnded] };
  });

type AppliedMealWrites = { usageEvents: UsageEvent[]; snapshots: CorrectedDishSnapshot[] };

const nothingApplied: AppliedMealWrites = { usageEvents: [], snapshots: [] };

const applyMealWrites = (
  appendSyncWrites: RecordChangeWrites["appendSyncWrites"],
  stores: RecordKindStores,
  { sentText }: BegunReplyAttempt,
  outcome: ReplyAttemptOutcome,
  appliedAt: Date,
): { outcome: ReplyAttemptOutcome; applied: AppliedMealWrites } => {
  if (outcome.result !== "succeeded") {
    return { outcome, applied: nothingApplied };
  }
  const {
    mealCorrections: corrections,
    removedMealIds,
    answeredMeals,
    mealRepeats,
    usage,
  } = outcome;
  const applied = applyReplyMealWrites(appendSyncWrites, stores, {
    sentText,
    corrections,
    removedMealIds,
    answeredMeals,
    mealRepeats,
    appliedAt,
  });
  return R.isSuccess(applied)
    ? { outcome, applied: applied.value }
    : { outcome: { result: "invalid_response", usage }, applied: nothingApplied };
};
