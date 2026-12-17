import ssg from "@hono/vite-ssg";
import { defineConfig, type Plugin } from "vite";
import { appStoreBadgeImageSecurityPolicy, securityHeaders } from "./src/security-headers.ts";

const writeHeadersFile = (): Plugin => ({
  name: "nu-tori-headers-file",
  apply: "build",
  generateBundle() {
    const lines = Object.entries(securityHeaders).map(([name, value]) => `  ${name}: ${value}`);
    // /* の Content-Security-Policy を「!」で外してから付ける。同じ名前のヘッダーは足し合わされ、決まりが2つとも効くため
    const badgeLines = [
      appStoreBadgeImageSecurityPolicy.path,
      "  ! Content-Security-Policy",
      `  Content-Security-Policy: ${appStoreBadgeImageSecurityPolicy.contentSecurityPolicy}`,
    ];
    this.emitFile({
      type: "asset",
      fileName: "_headers",
      source: ["/*", ...lines, ...badgeLines, ""].join("\n"),
    });
  },
});

export default defineConfig(({ mode }) => ({
  build: { outDir: mode === "test" ? ".wrangler/test-dist" : "dist", emptyOutDir: true },
  plugins: [
    ssg({ entry: mode === "test" ? "./src/testing/test-site-app.tsx" : "./src/site-app.tsx" }),
    writeHeadersFile(),
  ],
}));
