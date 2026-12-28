import { defineConfig } from "cf/config";
import { readEnvironment } from "../read-environment/index.ts";
import * as entrypoint from "./index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: (context) => ({
    // 名前を変えると、Cloudflare に別の Worker ができ、古いほうが残る
    name: `nu-tori-eating-out-pdf-${readEnvironment(context)}`,
    entrypoint,
    compatibilityDate: "2026-08-22",
    workersDev: false,
    previewUrls: false,
    observability: { enabled: true },
  }),
});
