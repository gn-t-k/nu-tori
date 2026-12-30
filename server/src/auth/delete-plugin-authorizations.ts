import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { pluginAuthenticationTables } from "./plugin-authentication-tables";

const { oauthAccessToken, oauthConsent, oauthRefreshToken, pluginSession } =
  pluginAuthenticationTables;

export const deletePluginAuthorizations = async (
  d1: D1Database,
  accountId: string,
): Promise<void> => {
  const db = drizzle(d1);
  await db.batch([
    db.delete(oauthConsent).where(eq(oauthConsent.userId, accountId)),
    db.delete(oauthAccessToken).where(eq(oauthAccessToken.userId, accountId)),
    db.delete(oauthRefreshToken).where(eq(oauthRefreshToken.userId, accountId)),
    db.delete(pluginSession).where(eq(pluginSession.userId, accountId)),
  ]);
};
