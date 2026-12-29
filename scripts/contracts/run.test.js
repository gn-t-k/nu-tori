"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { copyFileSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { describe, it, before, after } = require("node:test");

const run = (contracts) => {
  const root = mkdtempSync(join(tmpdir(), "contracts-run-"));
  const directory = join(root, "scripts/contracts");
  mkdirSync(directory, { recursive: true });
  copyFileSync(join(__dirname, "run"), join(directory, "run"));
  for (const [name, text] of Object.entries(contracts)) writeFileSync(join(directory, name), text);
  const result = spawnSync(process.execPath, [join(directory, "run")], { encoding: "utf8" });
  return { root, result };
};

const KEPT = 'module.exports = { name: "守られた約束", check: () => [] };\n';

describe("scripts/contracts/ の約束を全部当てる", () => {
  describe("守られていない約束が2つあるとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({
        "a.js": 'module.exports = { name: "1つめの約束", check: (root) => [`${root} の x が違う`, "y が違う"] };\n',
        "b.js": KEPT,
        "c.js": 'module.exports = { name: "2つめの約束", check: () => ["z が違う"] };\n',
        "c.test.js": 'throw new Error("テストは約束として読まない");\n',
      }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("守られていない約束を全部、名前とファイルごとに出して落ちること", () => {
      assert.equal(result.status, 1);
      assert.equal(
        result.stderr,
        `1つめの約束（scripts/contracts/a.js）\n  ${root} の x が違う\n  y が違う\n2つめの約束（scripts/contracts/c.js）\n  z が違う\n`,
      );
    });
  });

  describe("どの約束も守られているとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({ "a.js": KEPT, "b.js": KEPT }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("何も出さずに通ること", () => {
      assert.equal(result.stderr, "");
      assert.equal(result.status, 0);
    });
  });
});
