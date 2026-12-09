export const subscriptionTransactionRejectionCodes = [
  "transaction_unverified",
  "environment_unsupported",
  "product_unknown",
  "expires_date_missing",
] as const;

export type SubscriptionTransactionRejectionCode =
  (typeof subscriptionTransactionRejectionCodes)[number];
