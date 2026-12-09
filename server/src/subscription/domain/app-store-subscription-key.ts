import type { AppStoreSubscriptionTransaction } from "./read-app-store-subscription-transaction";
import type { AppStoreSubscriptionEnvironment } from "./subscription-transaction-fact";

export type AppStoreSubscriptionKey = {
  environment: AppStoreSubscriptionEnvironment;
  appStoreOriginalTransactionId: string;
};

export const toAppStoreSubscriptionKey = ({
  environment,
  appStoreOriginalTransactionId,
}: AppStoreSubscriptionTransaction): AppStoreSubscriptionKey => ({
  environment,
  appStoreOriginalTransactionId,
});
