import type { UsageEvent } from "../../domain/usage-event";
import type { SubscriptionStatusFacts } from "./subscription-status-store";

export const createSubscriptionExpiredEvent = (
  facts: Pick<SubscriptionStatusFacts, "transactions" | "isExcludedByEarlierAccount">,
  { byRevocation }: { byRevocation: boolean },
): UsageEvent => ({
  name: "subscription_expired",
  hasPurchased: facts.transactions.length > 0,
  byRevocation,
  rebuiltAccount: facts.isExcludedByEarlierAccount,
});
