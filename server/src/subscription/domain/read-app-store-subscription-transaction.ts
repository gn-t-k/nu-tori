import { R } from "@praha/byethrow";
import { ErrorFactory } from "@praha/error-factory";
import { match } from "ts-pattern";
import type { AppStoreTransaction } from "../../app-store/verify-app-store-transaction";
import {
  type AppStoreSubscriptionEnvironment,
  appStoreProductPlans,
  type SubscriptionTransactionReason,
} from "./subscription-transaction-fact";

export type AppStoreSubscriptionTransaction = {
  environment: AppStoreSubscriptionEnvironment;
  appStoreOriginalTransactionId: string;
  appStoreTransactionId: string;
  appStoreProductId: string;
  transactionReason: SubscriptionTransactionReason;
  purchasedAt: Date;
  expiresAt: Date;
  appAccountToken: string | undefined;
  revokedAt: Date | undefined;
};

export const readAppStoreSubscriptionTransaction = (
  transaction: AppStoreTransaction,
  bundleId: string,
): R.Result<AppStoreSubscriptionTransaction, SubscriptionTransactionRejectedError> => {
  const environment = match(transaction.environment)
    .returnType<AppStoreSubscriptionEnvironment | undefined>()
    .with("Production", () => "production")
    .with("Sandbox", () => "sandbox")
    .with("Xcode", "LocalTesting", () => undefined)
    .exhaustive();
  if (environment === undefined) {
    return R.fail(new SubscriptionTransactionRejectedError({ reason: "environment_unsupported" }));
  }
  if (transaction.bundleId !== bundleId) {
    return R.fail(new SubscriptionTransactionRejectedError({ reason: "bundle_id_mismatch" }));
  }
  if (!Object.hasOwn(appStoreProductPlans, transaction.productId)) {
    return R.fail(new SubscriptionTransactionRejectedError({ reason: "product_unknown" }));
  }
  if (transaction.expiresDate === undefined) {
    return R.fail(new SubscriptionTransactionRejectedError({ reason: "expires_date_missing" }));
  }
  return R.succeed({
    environment,
    appStoreOriginalTransactionId: transaction.originalTransactionId,
    appStoreTransactionId: transaction.transactionId,
    appStoreProductId: transaction.productId,
    transactionReason: match(transaction.transactionReason)
      .returnType<SubscriptionTransactionReason>()
      .with("PURCHASE", () => "purchase")
      .with("RENEWAL", () => "renewal")
      .exhaustive(),
    purchasedAt: new Date(transaction.purchaseDate),
    expiresAt: new Date(transaction.expiresDate),
    appAccountToken: transaction.appAccountToken?.toLowerCase(),
    revokedAt:
      transaction.revocationDate === undefined ? undefined : new Date(transaction.revocationDate),
  });
};

export class SubscriptionTransactionRejectedError extends ErrorFactory({
  name: "SubscriptionTransactionRejectedError",
  message: "受け付けない取引",
  fields: ErrorFactory.fields<{
    reason:
      | "environment_unsupported"
      | "bundle_id_mismatch"
      | "product_unknown"
      | "expires_date_missing";
  }>(),
}) {}
