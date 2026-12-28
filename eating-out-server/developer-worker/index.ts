import type { InferEnv, UnwrapConfig } from "cf/config";
import type config from "./cloudflare.config";
import { handleDeveloperRequest } from "./handle-developer-request";

type DeclaredEnv = InferEnv<UnwrapConfig<(typeof config)["worker"]>>;

// まだ置いていない秘密の値。bindings.secret() で宣言すると、無いときにデプロイが失敗する
type OptionalKeys = { EATING_OUT_STOP_KEY?: string; EATING_OUT_GROW_KEY?: string };

export default {
  fetch: (request, env) =>
    handleDeveloperRequest(
      request,
      { stop: env.EATING_OUT_STOP_KEY, grow: env.EATING_OUT_GROW_KEY },
      env.OPERATIONS,
    ),
} satisfies ExportedHandler<DeclaredEnv & OptionalKeys>;
