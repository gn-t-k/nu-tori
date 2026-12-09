import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { generateRecordId } from "../../domain/record-id";
import { subscriptionD1Tables } from "./subscription-d1-tables";

const { appAccountTokens } = subscriptionD1Tables;

export const createAppAccountTokenStore = (d1: D1Database) => {
  const db = drizzle(d1);
  const find = async (accountId: string): Promise<string | undefined> => {
    const row = await db
      .select({ appAccountToken: appAccountTokens.appAccountToken })
      .from(appAccountTokens)
      .where(eq(appAccountTokens.accountId, accountId))
      .get();
    return row?.appAccountToken;
  };
  return {
    issue: async (accountId: string): Promise<string> => {
      const existing = await find(accountId);
      if (existing !== undefined) {
        return existing;
      }
      await db
        .insert(appAccountTokens)
        .values({ accountId, appAccountToken: generateRecordId() })
        .onConflictDoNothing({ target: appAccountTokens.accountId });
      const issued = await find(accountId);
      if (issued === undefined) {
        throw new Error("書いた購入者のトークンが読めない");
      }
      return issued;
    },
    findAccountId: async (appAccountToken: string): Promise<string | undefined> => {
      const row = await db
        .select({ accountId: appAccountTokens.accountId })
        .from(appAccountTokens)
        .where(eq(appAccountTokens.appAccountToken, appAccountToken))
        .get();
      return row?.accountId;
    },
  };
};
