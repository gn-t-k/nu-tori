import {
  appStoreProductPlans,
  type SubscriptionPlan,
  type SubscriptionTransactionFact,
} from "../subscription-transaction-fact";

// App Store の通知は順番が入れ替わって届くので、届いた取引の全部から毎回出す
export type Subscription =
  | { type: "none" }
  | {
      type: "subscribed";
      plan: SubscriptionPlan;
      periodEndsAt: Date;
      billingGrace: { type: "none" } | { type: "granted"; endsAt: Date };
    };

export const computeSubscription = (
  transactions: readonly SubscriptionTransactionFact[],
): Subscription => {
  const valid = transactions.filter(({ revocations }) =>
    revocations.every(({ reversed }) => reversed),
  );
  const latest = valid.reduce<SubscriptionTransactionFact | undefined>(
    (found, candidate) =>
      found === undefined || candidate.expiresAt > found.expiresAt ? candidate : found,
    undefined,
  );
  if (latest === undefined) {
    return { type: "none" };
  }
  const graceEndsAt = valid
    .flatMap(({ gracePeriodExpiresAts }) => gracePeriodExpiresAts)
    .reduce<Date | undefined>(
      (found, candidate) => (found === undefined || candidate > found ? candidate : found),
      undefined,
    );
  return {
    type: "subscribed",
    plan: findPlan(latest.appStoreProductId),
    periodEndsAt: latest.expiresAt,
    billingGrace:
      graceEndsAt !== undefined && graceEndsAt > latest.expiresAt
        ? { type: "granted", endsAt: graceEndsAt }
        : { type: "none" },
  };
};

const findPlan = (appStoreProductId: string): SubscriptionPlan => {
  const plan = appStoreProductPlans[appStoreProductId];
  if (plan === undefined) {
    throw new Error("知らない商品の取引がある");
  }
  return plan;
};
