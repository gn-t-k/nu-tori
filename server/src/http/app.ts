import { OpenAPIHono } from "@hono/zod-openapi";
import { sentry } from "@sentry/hono/cloudflare";
import { createSentryOptions } from "../observability/create-sentry-options";
import { accountRoutes } from "./account-routes";
import { appStoreServerNotificationRoutes } from "./app-store-server-notification-routes";
import { appleServerNotificationRoutes } from "./apple-server-notification-routes";
import { e2eEstimationAttemptRoutes } from "./e2e-estimation-attempt-routes";
import { e2ePluginSessionRoutes } from "./e2e-plugin-session-routes";
import { e2eSessionRoutes } from "./e2e-session-routes";
import { goalSetupRoutes } from "./goal-setup-routes";
import { healthRoutes } from "./health-routes";
import { limitRequestBody } from "./limit-request-body";
import { mealPhotoRoutes } from "./meal-photo-routes";
import { observeRequest } from "./observe-request";
import { pluginRoutes } from "./plugin-routes";
import { rejectUnsupportedAppBuild } from "./reject-unsupported-app-build";
import { replyStreamRoutes } from "./reply-stream-routes";
import { sessionRoutes } from "./session-routes";
import { syncRoutes } from "./sync-routes";
import { subscriptionRoutes } from "./subscription-routes";
import { termsAgreementRoutes } from "./terms-agreement-routes";

export const app = new OpenAPIHono<{ Bindings: Env }>();

app
  .use(sentry(app, createSentryOptions))
  .use(observeRequest)
  .use("/v1/*", rejectUnsupportedAppBuild)
  .use(limitRequestBody)
  .route("/", sessionRoutes)
  .route("/", e2eSessionRoutes)
  .route("/", e2ePluginSessionRoutes)
  .route("/", e2eEstimationAttemptRoutes)
  .route("/", healthRoutes)
  .route("/", accountRoutes)
  .route("/", syncRoutes)
  .route("/", mealPhotoRoutes)
  .route("/", goalSetupRoutes)
  .route("/", replyStreamRoutes)
  .route("/", termsAgreementRoutes)
  .route("/", subscriptionRoutes)
  .route("/", appleServerNotificationRoutes)
  .route("/", appStoreServerNotificationRoutes)
  .route("/", pluginRoutes);

app.openAPIRegistry.registerComponent("securitySchemes", "session", {
  type: "http",
  scheme: "bearer",
});
