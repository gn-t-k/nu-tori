import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { generateRecordId } from "../../domain/record-id";
import type { AppStoreSubscriptionKey } from "../domain/app-store-subscription-key";
import { subscriptionD1Tables } from "./subscription-d1-tables";

const { appStoreSubscriptionRoutes } = subscriptionD1Tables;

export const createAppStoreSubscriptionRouteStore = (d1: D1Database) => {
  const db = drizzle(d1);
  const findAccountId = async ({
    environment,
    appStoreOriginalTransactionId,
  }: AppStoreSubscriptionKey): Promise<string | undefined> => {
    const row = await db
      .select({ accountId: appStoreSubscriptionRoutes.accountId })
      .from(appStoreSubscriptionRoutes)
      .where(
        and(
          eq(appStoreSubscriptionRoutes.environment, environment),
          eq(
            appStoreSubscriptionRoutes.appStoreOriginalTransactionId,
            appStoreOriginalTransactionId,
          ),
        ),
      )
      .get();
    return row?.accountId;
  };
  return {
    findAccountId,
    link: async (accountId: string, key: AppStoreSubscriptionKey): Promise<string> => {
      await db
        .insert(appStoreSubscriptionRoutes)
        .values({ id: generateRecordId(), accountId, ...key })
        .onConflictDoNothing({
          target: [
            appStoreSubscriptionRoutes.environment,
            appStoreSubscriptionRoutes.appStoreOriginalTransactionId,
          ],
        });
      const owner = await findAccountId(key);
      if (owner === undefined) {
        throw new Error("書いた案内が読めない");
      }
      return owner;
    },
  };
};
