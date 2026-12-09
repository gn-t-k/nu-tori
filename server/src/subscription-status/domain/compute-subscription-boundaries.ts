import { match } from "ts-pattern";
import { computeNextDayStart } from "../../estimation/domain/compute-next-day-start";
import { computeFreeTrial } from "../../subscription/domain/compute-free-trial";
import { computeSubscription } from "../../subscription/domain/compute-subscription";
import { computeSubscriptionEnd } from "../../subscription/domain/compute-subscription-end";
import type { SubscriptionStatusFacts } from "./subscription-status-store";

export const computeSubscriptionBoundaries = (
  facts: Omit<SubscriptionStatusFacts, "firstSignInId" | "isTestUser">,
  timeZone: string,
): {
  freeTrialEnd: Date | undefined;
  subscriptionEnd: Date | undefined;
} => {
  return {
    freeTrialEnd: match(computeFreeTrial(facts))
      .with({ type: "available" }, ({ lastDay }) => computeNextDayStart(lastDay, timeZone).startsAt)
      .with({ type: "used_by_earlier_account" }, () => undefined)
      .exhaustive(),
    subscriptionEnd: computeSubscriptionEnd(computeSubscription(facts.transactions)),
  };
};
