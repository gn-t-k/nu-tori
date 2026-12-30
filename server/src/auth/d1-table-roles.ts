import type { TableRole } from "../durable-object/table-role";
import type { d1Tables } from "./d1-tables";

export const d1TableRoles: Record<keyof typeof d1Tables, TableRole> = {
  user: { role: "source" },
  session: { role: "secret" },
  account: { role: "source" },
  verification: { role: "secret" },
  pluginSession: { role: "secret" },
  jwks: { role: "secret" },
  oauthClient: {
    role: "derived",
    rebuiltWhen:
      "つなぐ相手が authorize か token を呼んだとき（相手の公開のメタデータから。行を消すと同意とトークンも消えるので、上書きで直す）",
  },
  oauthResource: {
    role: "derived",
    rebuiltWhen: "アイソレートの中で最初に認可サーバーを作ったとき（設定から）",
  },
  oauthClientResource: { role: "derived", rebuiltWhen: "つなぐ相手の行を作るとき（設定から）" },
  oauthRefreshToken: { role: "secret" },
  oauthAccessToken: { role: "secret" },
  oauthConsent: { role: "source" },
  oauthClientAssertion: { role: "secret" },
  appleRefreshTokens: { role: "secret" },
  appAccountTokens: { role: "source" },
  appStoreSubscriptionRoutes: { role: "source" },
  freeTrialUsages: { role: "source" },
  testUsers: { role: "source" },
};
