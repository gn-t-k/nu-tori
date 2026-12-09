import type { UsageEvent } from "../../domain/usage-event";
import { computeSubscriptionBoundaries } from "./compute-subscription-boundaries";
import { createSubscriptionExpiredEvent } from "./create-subscription-expired-event";
import { hasPassedWithinDay } from "./has-passed-within-day";
import type { SubscriptionStatusFacts } from "./subscription-status-store";

export const findDeadlineExpiredEvent = (
  facts: SubscriptionStatusFacts,
  timeZone: string,
  now: Date,
): UsageEvent | undefined => {
  if (
    facts.isTestUser ||
    (facts.transactions.length > 0 &&
      facts.transactions.every(({ environment }) => environment === "sandbox"))
  ) {
    return undefined;
  }
  const { freeTrialEnd, subscriptionEnd } = computeSubscriptionBoundaries(facts, timeZone);
  const accessEnd =
    subscriptionEnd === undefined || (freeTrialEnd !== undefined && freeTrialEnd > subscriptionEnd)
      ? freeTrialEnd
      : subscriptionEnd;
  return hasPassedWithinDay(accessEnd, now)
    ? createSubscriptionExpiredEvent(facts, { byRevocation: false })
    : undefined;
};
