import { execFileSync } from "node:child_process";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";
import { unstable_readConfig } from "wrangler";

const pdfWorker = unstable_readConfig({ config: "pdf-worker/wrangler.jsonc" });
const pdfWorkerBundle = ".wrangler/test-pdf-worker";

const bundlePdfWorker = `deploy --dry-run --env= --config pdf-worker/wrangler.jsonc --outdir ../${pdfWorkerBundle}`;
execFileSync("wrangler", bundlePdfWorker.split(" "), { stdio: "pipe" });

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: {
        workers: [
          {
            name: pdfWorker.name ?? "",
            compatibilityDate: pdfWorker.compatibility_date ?? "",
            modules: true,
            scriptPath: `${pdfWorkerBundle}/index.js`,
          },
        ],
      },
    }),
  ],
  test: { restoreMocks: true },
});
