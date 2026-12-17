import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { unstable_getMiniflareWorkerOptions, unstable_readConfig } from "wrangler";
import { defineConfig } from "vitest/config";

// テストの実行環境の main の Worker（SELF）は、assets の振り分けの前段（run_worker_first）を通らない。
const {
  // 束ねたあとの1つの JS を渡すので、wrangler の束ねの決まりは要らない（miniflare の v5 が受け付けない）
  workerOptions: { modulesRules: _modulesRules, ...siteWorkerOptions },
} = unstable_getMiniflareWorkerOptions("./wrangler.jsonc");

const {
  workerOptions: { modulesRules: _testDistModulesRules, ...testDistWorkerOptions },
} = unstable_getMiniflareWorkerOptions("./wrangler.jsonc", undefined, {
  overrides: { assets: { directory: "./.wrangler/test-dist" } },
});

const { vars } = unstable_readConfig({ config: "./wrangler.jsonc" });

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: {
        serviceBindings: {
          SITE: "nu-tori-site-test",
          SITE_WITH_LANDING_VARIANTS: "nu-tori-site-with-landing-variants-test",
          SITE_WITHOUT_LANDING_VARIANTS: "nu-tori-site-without-landing-variants-test",
          SITE_WITH_LEARN_PAGES_LISTED: "nu-tori-site-with-learn-pages-listed-test",
        },
        workers: [
          {
            ...siteWorkerOptions,
            name: "nu-tori-site-test",
            modules: true,
            scriptPath: "./.wrangler/test-worker/worker.js",
          },
          {
            ...testDistWorkerOptions,
            name: "nu-tori-site-with-landing-variants-test",
            modules: true,
            scriptPath: "./.wrangler/test-landing-variants-worker/landing-variants-test-worker.js",
            bindings: { ...vars, LP_VARIANTS: ["a", "b"] },
          },
          {
            ...siteWorkerOptions,
            name: "nu-tori-site-without-landing-variants-test",
            modules: true,
            scriptPath: "./.wrangler/test-worker/worker.js",
            bindings: { ...vars, LP_VARIANTS: [] },
          },
          {
            ...testDistWorkerOptions,
            name: "nu-tori-site-with-learn-pages-listed-test",
            modules: true,
            scriptPath: "./.wrangler/test-worker/worker.js",
          },
        ],
      },
    }),
  ],
  test: {
    include: ["src/**/*.test.ts"],
    restoreMocks: true,
  },
});
