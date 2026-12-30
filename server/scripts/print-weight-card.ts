import { readFileSync } from "node:fs";
import { build } from "esbuild";

// 体重の入力カードは、外の読み込みの無い HTML 1枚で配るので、スクリプトを1つに束ねて埋める
const bundled = await build({
  entryPoints: ["weight-card/weight-card.ts"],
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
const template = readFileSync("weight-card/weight-card.html", "utf8");
if (!template.includes(placeholder)) {
  throw new Error(`weight-card.html に ${placeholder} が無い`);
}
process.stdout.write(template.replace(placeholder, () => script.trimEnd()));
