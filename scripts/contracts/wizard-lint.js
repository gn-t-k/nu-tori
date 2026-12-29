"use strict";

const { readdirSync, readFileSync, statSync } = require("node:fs");
const { join } = require("node:path");

const SHELLCHECK_LINE = "# shellcheck disable=SC1087,SC2329";
const LIBRARY_MARKER = /^# STAGES: author this section/mu;
const VARIABLE_BEFORE_MULTIBYTE = /\$[A-Za-z_]\w*[^\x00-\x7F]/u;

const check = (root) => {
  const problems = [];
  for (const path of wizards(root)) {
    const lines = readFileSync(join(root, path), "utf8").split("\n");
    if (lines[1] !== SHELLCHECK_LINE) {
      problems.push(
        `${path}:2: シバンの次の行を「${SHELLCHECK_LINE}」にする。` +
          "どちらもひな形のライブラリ（STAGES の印より上）の分で、SC1087 は $e[ を配列と見る誤り、SC2329 は段で使わない helper。ライブラリは直さない",
      );
    }
    lines.forEach((line, index) => {
      if (VARIABLE_BEFORE_MULTIBYTE.test(line)) {
        problems.push(
          `${path}:${index + 1}: 日本語の文字のすぐ前の変数を \${name} で囲む。` +
            "ウィザードは macOS の bash 3.2 で動き、bash 3.2 は続く多バイト文字を変数の名前に含めて unbound variable で止まる",
        );
      }
    });
  }
  return problems;
};

const wizards = (root) =>
  readdirSync(join(root, "scripts"))
    .map((name) => `scripts/${name}`)
    .filter((path) => statSync(join(root, path)).isFile() && LIBRARY_MARKER.test(readFileSync(join(root, path), "utf8")))
    .sort();

module.exports = {
  name: "ウィザードが bash 3.2 で動く書き方で、ShellCheck の除外を置いているか",
  check,
};
