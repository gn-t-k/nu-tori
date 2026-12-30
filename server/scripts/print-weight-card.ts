import { readFileSync } from "node:fs";
import { build } from "esbuild";

const bundled = await build({
  entryPoints: ["src/plugin/weight-card/weight-card.ts"],
  bundle: true,
  format: "iife",
  target: "es2022",
  charset: "utf8",
  write: false,
});
const script = bundled.outputFiles[0]?.text ?? "";
if (/<\/script|<!--/iu.test(script)) {
  throw new Error("カードのスクリプトに、HTML を閉じる文字列がある");
}
const placeholder = "/* script */";
const template = readFileSync("src/plugin/weight-card/weight-card.html", "utf8");
if (!template.includes(placeholder)) {
  throw new Error(`weight-card.html に ${placeholder} が無い`);
}
process.stdout.write(template.replace(placeholder, () => script.trimEnd()));
