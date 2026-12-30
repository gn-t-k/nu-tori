import { subscriptionD1Tables } from "../subscription/d1/subscription-d1-tables";
import { appleRefreshTokenTables } from "./apple-refresh-token-tables";
import { authenticationTables } from "./authentication-tables";
import { pluginAuthenticationTables } from "./plugin/plugin-authentication-tables";

export const d1Tables = {
  ...authenticationTables,
  ...pluginAuthenticationTables,
  ...appleRefreshTokenTables,
  ...subscriptionD1Tables,
};
