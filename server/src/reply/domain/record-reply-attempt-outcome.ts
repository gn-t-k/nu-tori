import { R } from "@praha/byethrow";
import type { CorrectedDishSnapshot } from "../../ai-utterance/domain/corrected-dish-snapshot";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordChangeWrites } from "../../domain/record-change-writes";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { UsageEvent } from "../../domain/usage-event";
import { applyMealCorrections } from "./apply-meal-corrections";
import type { BegunReplyAttempt } from "./begin-reply-attempts";
import { computeReplyGenerationEndedEvent } from "./compute-reply-generation-ended-event";
import { concludeReplyAttempt } from "./conclude-reply-attempt";
import { maximumReplyAttempts } from "./maximum-reply-attempts";
import { findProviderErrorType } from "./reply-attempt";
import type { ReplyAttemptOutcome } from "./reply-attempt-outcome";

// 直しを当てられなかった試みは失敗に変わるので、書いた結果を返す
export const recordReplyAttemptOutcome = (
  writeRecordChanges: RecordChangeWriter,
  stores: RecordKindStores,
  attempt: BegunReplyAttempt,
  generated: ReplyAttemptOutcome,
  endedAt: Date,
): { outcome: ReplyAttemptOutcome; usageEvents: UsageEvent[] } =>
  writeRecordChanges(({ reply: writes, appendSyncWrites }) => {
    const { generationId } = attempt;
    const hasEnded = stores.reply.hasEnded(generationId);
    const { outcome, corrected } = hasEnded
      ? { outcome: generated, corrected: nothingCorrected }
      : applyCorrections(appendSyncWrites, stores, attempt, generated, endedAt);
    const { conclusion } = concludeReplyAttempt(outcome);
    writes.recordAttemptResult({ attemptId: attempt.attemptId, endedAt, conclusion });
    const attemptEnded: UsageEvent = {
      name: "reply_attempt_ended",
      result: outcome.result,
      usage: outcome.usage,
      providerErrorType: findProviderErrorType(conclusion),
    };
    if (hasEnded) {
      return { outcome, usageEvents: [attemptEnded] };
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
      for (const snapshot of corrected.snapshots) {
        stores.correctedDishSnapshot.insert(generationId, snapshot);
      }
      return {
        outcome,
        usageEvents: [
          ...corrected.usageEvents,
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
        outcome,
        usageEvents: [
          attemptEnded,
          computeReplyGenerationEndedEvent({ ...ended, final: { status: "failed" } }),
        ],
      };
    }
    return { outcome, usageEvents: [attemptEnded] };
  });

type Corrected = { usageEvents: UsageEvent[]; snapshots: CorrectedDishSnapshot[] };

const nothingCorrected: Corrected = { usageEvents: [], snapshots: [] };

const applyCorrections = (
  appendSyncWrites: RecordChangeWrites["appendSyncWrites"],
  stores: RecordKindStores,
  { sentText }: BegunReplyAttempt,
  outcome: ReplyAttemptOutcome,
  appliedAt: Date,
): { outcome: ReplyAttemptOutcome; corrected: Corrected } => {
  if (outcome.result !== "succeeded") {
    return { outcome, corrected: nothingCorrected };
  }
  const { mealCorrections: corrections, correctableMeals, usage } = outcome;
  const applied = applyMealCorrections(appendSyncWrites, stores, {
    sentText,
    corrections,
    correctableMeals,
    appliedAt,
  });
  return R.isSuccess(applied)
    ? { outcome, corrected: applied.value }
    : { outcome: { result: "invalid_response", usage }, corrected: nothingCorrected };
};
