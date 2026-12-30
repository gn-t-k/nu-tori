import { bindings, defineConfig, exports } from "cf/config";
import sourceWorkerConfig from "./source-worker/cloudflare.config.ts";
import { readEnvironment } from "./read-environment/index.ts";
import { maximumRunning } from "./src/domain/maximum-running.ts";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

const allStopped = { development: "false", production: "false", test: "false" };
// "true" の環境だけ、店の表をサーバーが AI で探して読む
const menuResearch = { development: "true", production: "false", test: "false" };

export default defineConfig({
  worker: (context) => {
    const environment = readEnvironment(context);
    const recheckMenuName = `nu-tori-eating-out-recheck-menu-${environment}`;
    const lookUpShopName = `nu-tori-eating-out-look-up-shop-${environment}`;
    const researchMenuName = `nu-tori-eating-out-research-menu-${environment}`;
    const worker = {
      name: `nu-tori-eating-out-${environment}`,
      entrypoint,
      compatibilityDate: "2026-08-22",
      // Sentry の SDK が AsyncLocalStorage を使う
      compatibilityFlags: ["nodejs_compat"],
      workersDev: false,
      previewUrls: false,
      observability: { enabled: true },
      exports: {
        CatalogDurableObject: exports.durableObject({ storage: "sqlite" }),
        StopsDurableObject: exports.durableObject({ storage: "sqlite" }),
        RecheckMenuWorkflow: exports.workflow({
          name: recheckMenuName,
          concurrency: { limit: maximumRunning.rechecks },
        }),
        LookUpShopWorkflow: exports.workflow({
          name: lookUpShopName,
          concurrency: { limit: maximumRunning.lookups },
        }),
        ResearchMenuWorkflow: exports.workflow({
          name: researchMenuName,
          concurrency: { limit: maximumRunning.researches },
        }),
      },
    };
    return {
      ...worker,
      // 場所のヒントはここに書けないので、src/durable-object/ の get-*-durable-object.ts で渡す
      env: {
        CATALOG: bindings.durableObject({ worker, exportName: "CatalogDurableObject" }),
        STOPS: bindings.durableObject({ worker, exportName: "StopsDurableObject" }),
        RECHECK_MENU: bindings.workflow({
          worker,
          exportName: "RecheckMenuWorkflow",
          name: recheckMenuName,
        }),
        LOOK_UP_SHOP: bindings.workflow({
          worker,
          exportName: "LookUpShopWorkflow",
          name: lookUpShopName,
        }),
        RESEARCH_MENU: bindings.workflow({
          worker,
          exportName: "ResearchMenuWorkflow",
          name: researchMenuName,
        }),
        SOURCE_READER: bindings.worker({ worker: sourceWorkerConfig.worker }),
        ALL_STOPPED: bindings.text(allStopped[environment]),
        MENU_RESEARCH: bindings.text(menuResearch[environment]),
        SENTRY_ENVIRONMENT: bindings.text(environment),
      },
    };
  },
});
