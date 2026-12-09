"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { describe, it, afterEach } = require("node:test");

const JOBS = `jobs:
  changes:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          paths: ignored-because-not-under-on
`;

let root;
const run = (files) => {
  root = mkdtempSync(join(tmpdir(), "required-workflow-paths-"));
  mkdirSync(join(root, ".github/workflows"), { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(join(root, ".github/workflows", name), text);
  return spawnSync(process.execPath, [join(__dirname, "required-workflow-paths"), root], { encoding: "utf8" });
};

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("必須のチェックのワークフローを on の paths で飛ばしていないか", () => {
  it("on に paths が無ければ通す", () => {
    const result = run({ "check.yml": `on:\n  pull_request:\n  push:\n    branches: [main]\n${JOBS}` });
    assert.equal(result.status, 0, result.stderr);
  });

  it("on の paths で飛ばしていれば、行と直し方を出して落とす", () => {
    const result = run({ "check.yml": `on:\n  pull_request:\n    paths:\n      - server/**\n${JOBS}` });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /check\.yml:3: .*on の paths がある.*changes のジョブの条件/u);
  });

  it("on の paths-ignore も落とす", () => {
    const result = run({ "check.yml": `on:\n  push:\n    paths-ignore: ["**.md"]\n${JOBS}` });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /on の paths-ignore がある/u);
  });

  it("必須でないワークフローの paths は見ない", () => {
    const result = run({ "check.yml": `on:\n  pull_request:\n${JOBS}`, "deploy.yml": `on:\n  push:\n    paths: [server/**]\n${JOBS}` });
    assert.equal(result.status, 0, result.stderr);
  });
});
