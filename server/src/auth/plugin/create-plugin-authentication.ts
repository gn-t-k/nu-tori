import { betterAuth } from "better-auth";
import { createPluginAuthenticationOptions } from "./create-plugin-authentication-options";

export const createPluginAuthentication = (env: Env, requestUrl: string) =>
  betterAuth(createPluginAuthenticationOptions(env, requestUrl));
