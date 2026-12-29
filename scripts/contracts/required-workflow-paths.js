"use strict";

const { existsSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

// GitHub は on の paths で飛ばしたワークフローの必須のチェックを保留のまま残す
const REQUIRED_WORKFLOWS = [".github/workflows/check.yml"];

const check = (root) =>
  REQUIRED_WORKFLOWS.filter((path) => existsSync(join(root, path))).flatMap((path) => findProblems(path, readFileSync(join(root, path), "utf8")));

const findProblems = (path, text) => {
  const problems = [];
  let inOn = false;
  text.split("\n").forEach((raw, index) => {
    if (raw.trim() === "" || raw.trim().startsWith("#")) return;
    const indent = raw.length - raw.trimStart().length;
    if (indent === 0) {
      inOn = /^["']?on["']?:/u.test(raw);
      return;
    }
    if (inOn && /^\s*(paths|paths-ignore):/u.test(raw)) {
      problems.push(
        `${path}:${index + 1}: 必須のチェックのワークフローに on の ${raw.trim().replace(/:.*$/u, "")} がある。ワークフローごと飛ぶと必須のチェックが保留のまま残るので、外して changes のジョブの条件（scripts/check --pick-targets）で飛ばす`,
      );
    }
  });
  return problems;
};

module.exports = {
  name: "必須のチェックのワークフローを on の paths で飛ばしていないか",
  check,
};
