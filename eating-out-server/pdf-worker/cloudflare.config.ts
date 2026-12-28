import { defineConfig } from "cf/config";
import { readEnvironment } from "../read-environment/index.ts";
import * as entrypoint from "./index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: (context) => ({
    name: `nu-tori-eating-out-pdf-${readEnvironment(context)}`,
    entrypoint,
    compatibilityDate: "2026-08-22",
    workersDev: false,
    previewUrls: false,
    observability: { enabled: true },
  }),
});
