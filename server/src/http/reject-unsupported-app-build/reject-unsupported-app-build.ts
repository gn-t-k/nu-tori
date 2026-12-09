import { createMiddleware } from "hono/factory";

export const rejectUnsupportedAppBuild = createMiddleware<{
  Bindings: { MINIMUM_APP_BUILD?: number };
  Variables: { unsupportedAppBuild?: number };
}>(async (c, next) => {
  // Apple が呼ぶ経路で、ビルド番号を送らない
  const excludedPaths = new Set([
    "/v1/apple-server-notifications",
    "/v1/app-store-server-notifications",
  ]);
  const minimumAppBuild = c.env.MINIMUM_APP_BUILD;
  const appBuild = parseAppBuild(c.req.header("x-app-build"));
  if (
    minimumAppBuild !== undefined &&
    !excludedPaths.has(c.req.path) &&
    appBuild < minimumAppBuild
  ) {
    c.set("unsupportedAppBuild", appBuild);
    return c.json({ code: "app_build_unsupported" }, 426);
  }
  return next();
});

const parseAppBuild = (header: string | undefined): number =>
  header !== undefined && /^[0-9]+$/.test(header) ? Number(header) : 0;
