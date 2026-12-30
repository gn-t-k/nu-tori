import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";
import { z } from "zod";

const workerOutputSchema = z.object({
  name: z.string(),
  compatibilityDate: z.string(),
  compatibilityFlags: z.array(z.string()),
});

export default defineConfig(({ mode }) => {
  execFileSync("cf", ["build", "--mode", mode], { cwd: "source-worker", stdio: "pipe" });
  const sourceWorkerOutput = "source-worker/.cloudflare/output/v1/workers/default";
  const { name, compatibilityDate, compatibilityFlags } = workerOutputSchema.parse(
    JSON.parse(readFileSync(`${sourceWorkerOutput}/worker.config.json`, "utf8")),
  );
  return {
    plugins: [
      cloudflareTest({
        config: true,
        main: "src/testing/served-sites.ts",
        miniflare: {
          workers: [
            {
              name,
              compatibilityDate,
              compatibilityFlags,
              modules: true,
              scriptPath: `${sourceWorkerOutput}/bundle/index.js`,
              // vitest-plugin-runner- は、cloudflareTest がテストを動かす Worker に付ける名前
              outboundService: { name: "vitest-plugin-runner-", entrypoint: "ServedSites" },
            },
          ],
        },
      }),
    ],
    test: { restoreMocks: true },
  };
});
