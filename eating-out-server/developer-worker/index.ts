import { handleDeveloperRequest } from "./handle-developer-request";

export default {
  fetch: (request, env) =>
    handleDeveloperRequest(
      request,
      { stop: env.EATING_OUT_STOP_KEY, grow: env.EATING_OUT_GROW_KEY },
      env.OPERATIONS,
    ),
} satisfies ExportedHandler<DeveloperWorkerEnv>;
