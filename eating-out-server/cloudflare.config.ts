import { bindings, defineConfig, exports } from "cf/config";
import pdfWorkerConfig from "./pdf-worker/cloudflare.config.ts";
import { readEnvironment } from "./read-environment/index.ts";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: (context) => {
    const worker = {
      name: `nu-tori-eating-out-${readEnvironment(context)}`,
      entrypoint,
      compatibilityDate: "2026-08-22",
      workersDev: false,
      previewUrls: false,
      observability: { enabled: true },
      exports: {
        CatalogDurableObject: exports.durableObject({ storage: "sqlite" }),
        StopsDurableObject: exports.durableObject({ storage: "sqlite" }),
      },
    };
    return {
      ...worker,
      // 場所のヒントはここに書けないので、src/durable-object/ の get-*-durable-object.ts で渡す
      env: {
        CATALOG: bindings.durableObject({ worker, exportName: "CatalogDurableObject" }),
        STOPS: bindings.durableObject({ worker, exportName: "StopsDurableObject" }),
        PDF_READER: bindings.worker({ worker: pdfWorkerConfig.worker }),
        ALL_STOPPED: bindings.text<string>("false"),
      },
    };
  },
});
