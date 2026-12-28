import { bindings, defineConfig } from "cf/config";
import mainWorkerConfig from "../cloudflare.config.ts";
import { readEnvironment } from "../read-environment/index.ts";
import * as entrypoint from "./index.ts" with { type: "cf-worker" };

const domains = {
  development: ["eating-out-developer-dev.nu-tori.app"],
  production: ["eating-out-developer.nu-tori.app"],
  test: [],
};

export default defineConfig({
  worker: (context) => {
    const environment = readEnvironment(context);
    return {
      name: `nu-tori-eating-out-developer-${environment}`,
      entrypoint,
      compatibilityDate: "2026-08-22",
      // Sentry の SDK が AsyncLocalStorage を使う
      compatibilityFlags: ["nodejs_compat"],
      domains: domains[environment],
      workersDev: false,
      previewUrls: false,
      observability: { enabled: true },
      env: {
        OPERATIONS: bindings.worker({
          worker: mainWorkerConfig.worker,
          exportName: "DeveloperOperations",
        }),
        SENTRY_ENVIRONMENT: bindings.text(environment),
      },
    };
  },
});
