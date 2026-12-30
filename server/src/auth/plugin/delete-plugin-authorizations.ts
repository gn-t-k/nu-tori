import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { authenticationTables } from "../authentication-tables";
import { pluginAuthenticationTables } from "./plugin-authentication-tables";

const { oauthAccessToken, oauthConsent, oauthRefreshToken, pluginSession } =
  pluginAuthenticationTables;
const { verification } = authenticationTables;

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
    // 引き換える前の認可コード。Better Auth は利用者の ID を値の JSON の中に持つ
    db
      .delete(verification)
      .where(
        sql`CASE WHEN json_valid(${verification.value}) THEN json_extract(${verification.value}, '$.userId') END = ${accountId}`,
      ),
  ]);
};
