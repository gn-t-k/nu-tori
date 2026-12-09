import { match } from "ts-pattern";
import { computeSubscriptionEnd } from "../../../subscription/domain/compute-subscription-end";
import { isWithinFreeTrial } from "../../../subscription/domain/is-within-free-trial";
import type { SubscriptionStatus } from "../subscription-status";

// #647 の「判定の決まり」の「使えるか」の裏
export const isSubscriptionExpired = (
  status: SubscriptionStatus,
  { countedOn, at }: { countedOn: string; at: Date },
): boolean =>
  match(status)
    .with({ type: "test_user" }, () => false)
    .with({ type: "regular" }, ({ freeTrial, subscription }) => {
      const subscriptionEnd = computeSubscriptionEnd(subscription);
      const isSubscribed =
        subscriptionEnd !== undefined && at.getTime() < subscriptionEnd.getTime();
      return !isSubscribed && !isWithinFreeTrial(freeTrial, countedOn);
    })
    .exhaustive();
