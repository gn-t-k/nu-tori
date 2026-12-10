import { bodyLimit } from "hono/body-limit";
import { createMiddleware } from "hono/factory";

export const limitRequestBody = createMiddleware(async (c, next) => {
  if (c.req.path.startsWith("/v1/meal-photos/")) {
    return next();
  }
  return c.req.path === "/v1/sync/writes" ? limitSyncWrites(c, next) : limitJson(c, next);
});

const limitSyncWrites = bodyLimit({
  maxSize: 2 * 1024 * 1024,
  onError: (c) => c.body(null, 413),
});

const limitJson = bodyLimit({ maxSize: 64 * 1024, onError: (c) => c.body(null, 413) });
