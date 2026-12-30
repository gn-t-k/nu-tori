import { createMiddleware } from "hono/factory";

export const requirePluginServed = createMiddleware<{ Bindings: { SERVES_PLUGIN: string } }>(
  async (c, next) => (c.env.SERVES_PLUGIN === "true" ? next() : c.notFound()),
);
