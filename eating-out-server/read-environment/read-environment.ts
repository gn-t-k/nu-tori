import type { ConfigContext } from "cf/config";

const environments = ["development", "production", "test"] as const;

export const readEnvironment = ({ mode = "development" }: Pick<ConfigContext, "mode">) => {
  const environment = environments.find((name) => name === mode);
  if (environment === undefined) {
    throw new Error(`知らない mode: ${mode}（${environments.join("・")} のどれかにする）`);
  }
  return environment;
};
