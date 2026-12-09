"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { describe, it, before, after } = require("node:test");

const LIBRARY = "# STAGES: author this section. One stage() per step the human takes.\n";

const run = (files) => {
  const root = mkdtempSync(join(tmpdir(), "wizard-lint-"));
  mkdirSync(join(root, "scripts"));
  for (const [name, text] of Object.entries(files)) writeFileSync(join(root, "scripts", name), text);
  const result = spawnSync(process.execPath, [join(__dirname, "wizard-lint"), root], { encoding: "utf8" });
  return { root, result };
};

describe("ウィザードの書き方", () => {
  describe("日本語の文字のすぐ前に囲まない変数があるとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({
        "a-wizard": `#!/usr/bin/env bash\n# shellcheck disable=SC1087,SC2329\n${LIBRARY}say "$name を置く"\nsay "$nameを置く"\n`,
      }));
    });
    after(() => rmSync(root, { recursive: true }));

    it("その行を指して落ちること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /scripts\/a-wizard:5: 日本語の文字のすぐ前の変数を \$\{name\} で囲む/u);
      assert.doesNotMatch(result.stderr, /a-wizard:4:/u);
    });
  });

  describe("シバンの次の行に ShellCheck の除外が無いとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({ "b-wizard": `#!/usr/bin/env bash\nset -euo pipefail\n${LIBRARY}` }));
    });
    after(() => rmSync(root, { recursive: true }));

    it("2行目を指して落ちること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /scripts\/b-wizard:2: シバンの次の行を「# shellcheck disable=SC1087,SC2329」にする/u);
    });
  });

  describe("決まりどおりのウィザードと、ウィザードでないスクリプトだけのとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({
        "c-wizard": `#!/usr/bin/env bash\n# shellcheck disable=SC1087,SC2329\n${LIBRARY}say "\${name}を置く"\n`,
        other: `#!/usr/bin/env bash\necho "$nameを置く"\n`,
      }));
    });
    after(() => rmSync(root, { recursive: true }));

    it("通ること", () => {
      assert.equal(result.stderr, "");
      assert.equal(result.status, 0);
    });
  });
});
