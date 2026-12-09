export const appStoreSubscriptionEnvironments = ["production", "sandbox"] as const;
export type AppStoreSubscriptionEnvironment = (typeof appStoreSubscriptionEnvironments)[number];

// App Store の transactionReason の値
export const subscriptionTransactionReasons = ["purchase", "renewal"] as const;
export type SubscriptionTransactionReason = (typeof subscriptionTransactionReasons)[number];

export const subscriptionTransactionReportTriggers = [
  "purchase",
  "restore",
  "transaction_updates",
] as const;
export type SubscriptionTransactionReportTrigger =
  (typeof subscriptionTransactionReportTriggers)[number];

export const subscriptionPlans = ["monthly", "yearly"] as const;
export type SubscriptionPlan = (typeof subscriptionPlans)[number];

// App Store Connect の商品の ID。表には持たない（#647 の「お金と回数」）
export const appStoreProductPlans: Readonly<Record<string, SubscriptionPlan>> = {
  "app.nu_tori.subscription.monthly": "monthly",
  "app.nu_tori.subscription.yearly": "yearly",
};

export type SubscriptionTransactionFact = {
  environment: AppStoreSubscriptionEnvironment;
  appStoreProductId: string;
  expiresAt: Date;
  revocations: readonly { reversed: boolean }[];
  gracePeriodExpiresAts: readonly Date[];
};
