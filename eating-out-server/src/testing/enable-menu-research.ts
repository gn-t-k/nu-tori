import { env } from "cloudflare:test";

export const enableMenuResearch = (
  settings: { MENU_RESEARCH?: string; ANTHROPIC_API_KEY?: string } = {},
): (() => void) => {
  const before = { MENU_RESEARCH: env.MENU_RESEARCH };
  Object.assign(env, { MENU_RESEARCH: "true", ANTHROPIC_API_KEY: "test-key", ...settings });
  return () => {
    Object.assign(env, before);
    Reflect.deleteProperty(env, "ANTHROPIC_API_KEY");
  };
};
