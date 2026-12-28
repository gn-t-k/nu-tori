import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => {
  execFileSync("cf", ["build", "--mode", mode], { cwd: "pdf-worker", stdio: "pipe" });
  const pdfWorkerOutput = "pdf-worker/.cloudflare/output/v1/workers/default";
  const { name, compatibilityDate }: { name: string; compatibilityDate: string } = JSON.parse(
    readFileSync(`${pdfWorkerOutput}/worker.config.json`, "utf8"),
  );
  return {
    plugins: [
      cloudflareTest({
        config: true,
        miniflare: {
          workers: [
            {
              name,
              compatibilityDate,
              modules: true,
              scriptPath: `${pdfWorkerOutput}/bundle/index.js`,
            },
          ],
        },
      }),
    ],
    test: { restoreMocks: true },
  };
});
