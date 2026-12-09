"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { describe, it, before, after } = require("node:test");

const JOBS = `jobs:
  changes:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          paths: ignored-because-not-under-on
`;

const run = (files) => {
  const root = mkdtempSync(join(tmpdir(), "required-workflow-paths-"));
  mkdirSync(join(root, ".github/workflows"), { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(join(root, ".github/workflows", name), text);
  const result = spawnSync(process.execPath, [join(__dirname, "required-workflow-paths"), root], { encoding: "utf8" });
  return { root, result };
};

describe("必須のチェックのワークフローを on の paths で飛ばしていないか", () => {
  describe("on に paths が無いとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({ "check.yml": `on:\n  pull_request:\n  push:\n    branches: [main]\n${JOBS}` }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("通すこと", () => {
      assert.equal(result.status, 0, result.stderr);
    });
  });

  describe("on の paths で飛ばしているとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({ "check.yml": `on:\n  pull_request:\n    paths:\n      - server/**\n${JOBS}` }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("行と直し方を出して落とすこと", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /check\.yml:3: .*on の paths がある.*changes のジョブの条件/u);
    });
  });

  describe("on の paths-ignore で飛ばしているとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({ "check.yml": `on:\n  push:\n    paths-ignore: ["**.md"]\n${JOBS}` }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("落とすこと", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /on の paths-ignore がある/u);
    });
  });

  describe("必須でないワークフローが on の paths で飛ばしているとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({ "check.yml": `on:\n  pull_request:\n${JOBS}`, "deploy.yml": `on:\n  push:\n    paths: [server/**]\n${JOBS}` }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("見ずに通すこと", () => {
      assert.equal(result.status, 0, result.stderr);
    });
  });
});
