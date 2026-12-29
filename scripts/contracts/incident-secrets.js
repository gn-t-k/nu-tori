"use strict";

const { existsSync, readdirSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const doc = "docs/agents/production-incidents.md";
const section = "## 鍵が漏れたとき";
const CONFIGS = [
  { path: "server/wrangler.jsonc", secretNames: (text) => requiredSecrets(text) },
  ...["cloudflare.config.ts", "developer-worker/cloudflare.config.ts", "source-worker/cloudflare.config.ts"].map((path) => ({
    path: `eating-out-server/${path}`,
    secretNames: (text) => secretBindings(text),
  })),
];

const check = (root) => {
  const keyTable = keyLeakSection(readFileSync(join(root, doc), "utf8"));
  if (keyTable === undefined) return [`${doc}: 見出し「${section}」が無い`];
  const prefixes = [...keyTable.matchAll(/`([A-Z0-9_]+)\*`/g)].map((match) => match[1]);
  const listed = (name) => new RegExp(`\\b${name}\\b`).test(keyTable) || prefixes.some((prefix) => name.startsWith(prefix));
  return declaredSecrets(root)
    .filter(({ name }) => !listed(name))
    .map(
      ({ name, where }) =>
        `${where}: 秘密の値 ${name} が ${doc} の「鍵が漏れたとき」の表に無い。置き場・発行するところ・漏れたときの危険・入れ替えるときの注意の行を足す`,
    );
};

const keyLeakSection = (text) => {
  const lines = text.split("\n");
  const start = lines.indexOf(section);
  if (start === -1) return undefined;
  const end = lines.findIndex((line, index) => index > start && /^#{1,6} /.test(line));
  return lines.slice(start + 1, end === -1 ? undefined : end).join("\n");
};

const declaredSecrets = (root) => {
  const found = new Map();
  for (const { path, secretNames } of CONFIGS.filter((config) => existsSync(join(root, config.path)))) {
    for (const name of secretNames(readFileSync(join(root, path), "utf8"))) found.set(name, path);
  }
  const workflows = join(root, ".github/workflows");
  const names = existsSync(workflows) ? readdirSync(workflows).filter((name) => /\.ya?ml$/.test(name)).sort() : [];
  for (const name of names) {
    for (const match of readFileSync(join(workflows, name), "utf8").matchAll(/secrets\.([A-Z0-9_]+)/g)) {
      if (match[1] !== "GITHUB_TOKEN" && !found.has(match[1])) found.set(match[1], `.github/workflows/${name}`);
    }
  }
  return [...found].map(([name, where]) => ({ name, where }));
};

const requiredSecrets = (text) =>
  [...text.matchAll(/"secrets"\s*:\s*\{\s*"required"\s*:\s*\[([^\]]*)\]/g)].flatMap(([, block]) =>
    [...block.matchAll(/"([A-Z0-9_]+)"/g)].map((match) => match[1]),
  );

const secretBindings = (text) => [...text.matchAll(/\b([A-Z0-9_]+)"?\s*:\s*bindings\s*\.\s*secret\b/g)].map((match) => match[1]);

module.exports = {
  name: "秘密の値が、本番で起きたときの手順の鍵の表に載っているか",
  check,
};
