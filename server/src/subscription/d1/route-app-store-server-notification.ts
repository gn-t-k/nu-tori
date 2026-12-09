import { toAppStoreSubscriptionKey } from "../domain/app-store-subscription-key";
import type { AppStoreSubscriptionTransaction } from "../domain/read-app-store-subscription-transaction";
import { createAppAccountTokenStore } from "./create-app-account-token-store";
import { createAppStoreSubscriptionRouteStore } from "./create-app-store-subscription-route-store";

export const routeAppStoreServerNotification = async (
  d1: D1Database,
  transaction: AppStoreSubscriptionTransaction,
): Promise<string | undefined> => {
  const routes = createAppStoreSubscriptionRouteStore(d1);
  const key = toAppStoreSubscriptionKey(transaction);
  const routedAccountId = await routes.findAccountId(key);
  if (routedAccountId !== undefined) {
    return routedAccountId;
  }
  if (transaction.appAccountToken === undefined) {
    return undefined;
  }
  const tokenAccountId = await createAppAccountTokenStore(d1).findAccountId(
    transaction.appAccountToken,
  );
  return tokenAccountId === undefined ? undefined : routes.link(tokenAccountId, key);
};
