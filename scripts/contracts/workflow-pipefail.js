"use strict";

const { existsSync, readdirSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const check = (root) => {
  const dir = join(root, ".github/workflows");
  const names = existsSync(dir) ? readdirSync(dir).filter((name) => /\.ya?ml$/.test(name)).sort() : [];
  return names.flatMap((name) => findProblems(`.github/workflows/${name}`, readFileSync(join(dir, name), "utf8")));
};

const findProblems = (path, text) => {
  const problems = [];
  let hasRun = false;
  let defaultBash = false;
  for (const { key, value, keyPath, line } of keyLines(text)) {
    if (key === "run" && value !== "") hasRun = true;
    if (key !== "shell" || !/(^|\.)(run|steps)\.shell$/.test(keyPath)) continue;
    if (value !== "bash") problems.push(`${path}:${line}: shell が bash でない（${value}）。pipefail が効くよう bash にする`);
    if (keyPath === "defaults.run.shell" && value === "bash") defaultBash = true;
  }
  if (hasRun && !defaultBash) {
    problems.unshift(`${path}: ワークフローの既定の shell が bash でない。pipefail が効くよう、先頭に defaults: run: shell: bash を置く`);
  }
  return problems;
};

const keyLines = (text) => {
  const result = [];
  const stack = [];
  let blockIndent = null;
  text.split("\n").forEach((raw, index) => {
    const indent = raw.length - raw.trimStart().length;
    const content = raw.trim();
    if (blockIndent !== null) {
      if (content === "" || indent > blockIndent) return;
      blockIndent = null;
    }
    if (content === "" || content.startsWith("#")) return;
    const match = /^((?:- +)*)([A-Za-z0-9_-]+):(?:\s+(.*?))?\s*$/.exec(raw.slice(indent));
    if (!match) return;
    const keyIndent = indent + match[1].length;
    const key = match[2];
    const value = (match[3] ?? "").replace(/\s+#.*$/, "").replace(/^(["'])(.*)\1$/, "$2");
    while (stack.length > 0 && stack[stack.length - 1].indent >= keyIndent) stack.pop();
    stack.push({ indent: keyIndent, key });
    result.push({ key, value, keyPath: stack.map((entry) => entry.key).join("."), line: index + 1 });
    if (/^[|>][-+0-9]*$/.test(value)) blockIndent = keyIndent;
  });
  return result;
};

module.exports = {
  name: "ワークフローの run が pipefail の効く shell で動くか",
  check,
};
