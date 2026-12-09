import { env } from "cloudflare:workers";
import { onTestFinished } from "vitest";

export const setMinimumAppBuild = (minimumAppBuild: number) => {
  Reflect.set(env, "MINIMUM_APP_BUILD", minimumAppBuild);
  onTestFinished(() => {
    Reflect.deleteProperty(env, "MINIMUM_APP_BUILD");
  });
};
