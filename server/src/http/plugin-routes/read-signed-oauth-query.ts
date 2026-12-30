import { verifyOAuthQueryParams } from "@better-auth/oauth-provider";

// verifyOAuthQueryParams は、署名のほかに期限も見る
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
