import type { SubscriptionStatusFacts, SubscriptionStatusStore } from "./subscription-status-store";

export const readSubscriptionFacts = (store: SubscriptionStatusStore): SubscriptionStatusFacts => {
  const facts = store.findFacts();
  if (facts === undefined) {
    throw new Error("最初のサインインが無いアカウントで、サブスクリプションの状態を読もうとした");
  }
  return facts;
};
