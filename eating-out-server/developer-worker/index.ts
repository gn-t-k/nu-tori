import { withSentry } from "@sentry/cloudflare";
import type { InferEnv, UnwrapConfig } from "cf/config";
import { createSentryOptions } from "../src/observability/create-sentry-options";
import type config from "./cloudflare.config";
import { handleDeveloperRequest } from "./handle-developer-request";

type DeclaredEnv = InferEnv<UnwrapConfig<(typeof config)["worker"]>>;

// bindings.secret() で宣言すると、値が置かれていないときにデプロイが失敗する
type OptionalKeys = { EATING_OUT_STOP_KEY?: string; EATING_OUT_GROW_KEY?: string };

export default withSentry(createSentryOptions, {
  fetch: (request, env) =>
    handleDeveloperRequest(
      request,
      { stop: env.EATING_OUT_STOP_KEY, grow: env.EATING_OUT_GROW_KEY },
      env.OPERATIONS,
    ),
} satisfies ExportedHandler<DeclaredEnv & OptionalKeys>);
