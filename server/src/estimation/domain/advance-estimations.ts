import { match, P } from "ts-pattern";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { UsageEvent } from "../../domain/usage-event";
import type { MealPhotoArchive } from "../../meal/domain/meal-photo-archive";
import { beginEstimationAttempts } from "./begin-estimation-attempts";
import type { EstimationAttemptOutcome } from "./estimation-attempt-outcome";
import type { EstimationProvider } from "./estimation-provider";
import { recordEstimationAttemptOutcome } from "./record-estimation-attempt-outcome";
import type { SearchShopItem } from "./search-shop-item";
import { runEstimationAttempt } from "./run-estimation-attempt";

// armAlarm は試みを書いたあと、呼ぶ前に呼ぶ。呼び出し中に Durable Object が止まっても、次に試みる時刻にアラームが動くため
export const advanceEstimations = async (
  writeRecordChanges: RecordChangeWriter,
  stores: Parameters<typeof beginEstimationAttempts>[1] &
    Parameters<typeof recordEstimationAttemptOutcome>[1],
  deps: {
    archive: MealPhotoArchive;
    provider: EstimationProvider;
    searchShopItem: SearchShopItem;
    armAlarm: () => Promise<void>;
  },
  now: Date,
): Promise<{
  usageEvents: UsageEvent[];
  attempts: AttemptReport[];
  // 本文を観測に足さない（docs/agents/server-llm.md、ADR-0017）
  providerErrors: unknown[];
  stoppedError: unknown;
}> => {
  const begun = beginEstimationAttempts(writeRecordChanges, stores, now);
  if (begun.attempts.length > 0) {
    await deps.armAlarm();
  }
  const settled = await Promise.allSettled(
    begun.attempts.map(async (attempt) => {
      const outcome = await runEstimationAttempt(deps, attempt);
      return {
        outcome,
        usageEvents: recordEstimationAttemptOutcome(
          writeRecordChanges,
          stores,
          attempt,
          outcome,
          new Date(),
        ),
      };
    }),
  );
  const usageEvents = [
    ...begun.usageEvents,
    ...settled.flatMap((attempt) =>
      attempt.status === "fulfilled" ? attempt.value.usageEvents : [],
    ),
  ];
  return {
    usageEvents,
    attempts: settled.map(toAttemptReport),
    providerErrors: settled.flatMap((attempt) =>
      attempt.status === "fulfilled" ? toProviderErrors(attempt.value.outcome) : [],
    ),
    stoppedError: settled.find((attempt) => attempt.status === "rejected")?.reason,
  };
};

type AttemptReport =
  | { result: "succeeded" }
  | {
      result: "timed_out" | "invalid_response";
      failedStage: "identify_dishes" | "match_ingredients";
    }
  | {
      result: "provider_error" | "bad_request";
      failedStage: "identify_dishes" | "match_ingredients";
      errorType: string;
    }
  | { result: undefined; failedStage: string | undefined };

const toProviderErrors = (outcome: EstimationAttemptOutcome): unknown[] =>
  match(outcome)
    .returnType<unknown[]>()
    .with({ result: P.union("succeeded", "timed_out", "invalid_response") }, () => [])
    .with({ result: P.union("provider_error", "bad_request") }, ({ providerError }) => [
      providerError,
    ])
    .exhaustive();

const toAttemptReport = (
  settled: PromiseSettledResult<{ outcome: EstimationAttemptOutcome }>,
): AttemptReport => {
  if (settled.status === "rejected") {
    const reason: unknown = settled.reason;
    return {
      result: undefined,
      failedStage:
        reason instanceof Error && "stage" in reason && typeof reason.stage === "string"
          ? reason.stage
          : undefined,
    };
  }
  return match(settled.value.outcome)
    .returnType<AttemptReport>()
    .with({ result: "succeeded" }, ({ result }) => ({ result }))
    .with({ result: P.union("timed_out", "invalid_response") }, ({ result, failedStage }) => ({
      result,
      failedStage,
    }))
    .with(
      { result: P.union("provider_error", "bad_request") },
      ({ result, failedStage, errorType }) => ({ result, failedStage, errorType }),
    )
    .exhaustive();
};
