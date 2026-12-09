import { findEarliest } from "../../../domain/find-earliest";
import { computeSubscriptionBoundaries } from "../compute-subscription-boundaries";
import { hasPassedWithinDay } from "../has-passed-within-day";
import type { SubscriptionStatusFacts } from "../subscription-status-store";

export const findSubscriptionCheck = (
  facts: Omit<SubscriptionStatusFacts, "firstSignInId" | "isTestUser">,
  timeZone: string,
  now: Date,
): { nextAt: Date | undefined; isDue: boolean } => {
  const { freeTrialEnd, subscriptionEnd } = computeSubscriptionBoundaries(facts, timeZone);
  const times = [freeTrialEnd, subscriptionEnd];
  return {
    nextAt: findEarliest(times.filter((time) => time !== undefined && time > now)),
    isDue: times.some((time) => hasPassedWithinDay(time, now)),
  };
};
