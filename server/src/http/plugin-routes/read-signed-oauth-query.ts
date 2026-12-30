import { verifyOAuthQueryParams } from "@better-auth/oauth-provider";

// 認可サーバーがページに渡した、署名つきの authorize の問い合わせ。書き換えられたか期限が切れていれば undefined
export const readSignedOAuthQuery = async (
  oauthQuery: string,
  secret: string,
): Promise<{ clientId: string; redirectUri: string } | undefined> => {
  if (!(await verifyOAuthQueryParams(oauthQuery, secret))) {
    return undefined;
  }
  const query = new URLSearchParams(oauthQuery);
  const clientId = query.get("client_id");
  const redirectUri = query.get("redirect_uri");
  return clientId === null || redirectUri === null ? undefined : { clientId, redirectUri };
};
