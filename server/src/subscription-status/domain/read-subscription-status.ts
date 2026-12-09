import { computeSubscriptionStatus } from "./compute-subscription-status";
import { readSubscriptionFacts } from "./read-subscription-facts";
import type { SubscriptionStatus } from "./subscription-status";
import type { SubscriptionStatusStore } from "./subscription-status-store";

export const readSubscriptionStatus = (store: SubscriptionStatusStore): SubscriptionStatus =>
  computeSubscriptionStatus(readSubscriptionFacts(store));
