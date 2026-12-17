import type { RecordKindStores } from "../../domain/record-kind-stores";
import { findSubscriptionCheck } from "./find-subscription-check";
import { findSubscriptionTimeZone } from "./find-subscription-time-zone";

export const readSubscriptionCheck = (
  stores: Pick<
    RecordKindStores,
    "subscriptionStatus" | "latestTimeZone" | "firstSignIn" | "estimationSchedule"
  >,
  now: Date,
): { nextAt: Date | undefined; isDue: boolean } | undefined => {
  const facts = stores.subscriptionStatus.findFacts();
  if (facts === undefined) {
    return undefined;
  }
  if (facts.isTestUser && stores.estimationSchedule.findHeldTargets().length > 0) {
    return { nextAt: now, isDue: true };
  }
  return findSubscriptionCheck(facts, findSubscriptionTimeZone(stores), now);
};
