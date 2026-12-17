import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { UsageEvent } from "../../domain/usage-event";
import { resumeHeldEstimations } from "../../estimation/domain/resume-held-estimations";
import { findDeadlineExpiredEvent } from "./find-deadline-expired-event";
import { findSubscriptionTimeZone } from "./find-subscription-time-zone";
import { readSubscriptionCheck } from "./read-subscription-check";
import { readSubscriptionFacts } from "./read-subscription-facts";

export const advanceSubscriptionCheck = (
  writeRecordChanges: RecordChangeWriter,
  stores: Pick<
    RecordKindStores,
    "subscriptionStatus" | "latestTimeZone" | "firstSignIn" | "estimationSchedule" | "meal"
  >,
  now: Date,
): UsageEvent[] => {
  const check = readSubscriptionCheck(stores, now);
  if (check?.isDue !== true) {
    return [];
  }
  const expiredEvent = writeRecordChanges(({ estimation }) => {
    resumeHeldEstimations(stores, estimation, now);
    return findDeadlineExpiredEvent(
      readSubscriptionFacts(stores.subscriptionStatus),
      findSubscriptionTimeZone(stores),
      now,
    );
  });
  return expiredEvent === undefined ? [] : [expiredEvent];
};
