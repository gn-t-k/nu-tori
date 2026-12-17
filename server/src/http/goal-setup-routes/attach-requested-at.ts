import { createMiddleware } from "hono/factory";
import { resolveRequestedAt } from "../e2e-access";

export const attachRequestedAt = createMiddleware<{
  Bindings: Env;
  Variables: { requestedAt: Date };
}>(async (c, next) => {
  c.set("requestedAt", await resolveRequestedAt(c.env, (name) => c.req.header(name)));
  return next();
});
