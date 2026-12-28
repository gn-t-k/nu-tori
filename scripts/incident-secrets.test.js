"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join } = require("node:path");
const { describe, it, before, after } = require("node:test");

const DOC = [
  "# 本番で起きたときの手順",
  "",
  "`OUTSIDE_KEY` と `OUTSIDE_PREFIX_*` は表の外で触れる。",
  "",
  "## 鍵が漏れたとき",
  "",
  "| `CLOUDFLARE_API_TOKEN` | GitHub |",
  "| `NU_TORI_ASC_*` | 環境 |",
  "| `BETTER_AUTH_SECRET` | Worker |",
  "",
  "## 個人情報が漏えいしたとき",
  "",
  "`LATER_KEY` は次の節で触れる。",
  "",
].join("\n");

const run = (files) => {
  const root = mkdtempSync(join(tmpdir(), "incident-secrets-"));
  for (const [path, text] of Object.entries({ "docs/agents/production-incidents.md": DOC, ...files })) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  const result = spawnSync(process.execPath, [join(__dirname, "incident-secrets"), root], { encoding: "utf8" });
  return { root, result };
};

describe("秘密の値が、本番で起きたときの手順の鍵の表に載っているかを見る", () => {
  describe("Worker の秘密の値が表に無いとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({ "server/wrangler.jsonc": '{ "secrets": { "required": ["BETTER_AUTH_SECRET", "NEW_KEY"] } }' }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("宣言した場所と名前、足す先の文書を出して落ちること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /^server\/wrangler\.jsonc: 秘密の値 NEW_KEY が docs\/agents\/production-incidents\.md/m);
    });
  });

  describe("外食サーバーの2つの Worker の秘密の値が表に無いとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({
        "eating-out-server/cloudflare.config.ts": "env: { ALL_STOPPED: bindings.text<string>(\"false\"), NEW_MAIN_KEY: bindings.secret() }",
        "eating-out-server/developer-worker/cloudflare.config.ts": "env: {\n  NEW_DEVELOPER_KEY: bindings.secret(),\n}",
      }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("秘密の値だけを、それぞれの宣言した場所と名前を出して落ちること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /^eating-out-server\/cloudflare\.config\.ts: 秘密の値 NEW_MAIN_KEY が/m);
      assert.match(result.stderr, /^eating-out-server\/developer-worker\/cloudflare\.config\.ts: 秘密の値 NEW_DEVELOPER_KEY が/m);
      assert.doesNotMatch(result.stderr, /ALL_STOPPED/);
    });
  });

  describe("ワークフローの秘密の値が表に無いとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({ ".github/workflows/a.yml": "env:\n  A: ${{ secrets.NEW_TOKEN }}\n" }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("宣言したワークフローと名前を出して落ちること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /^\.github\/workflows\/a\.yml: 秘密の値 NEW_TOKEN が/m);
    });
  });

  describe("名前の頭だけが表の値と同じとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({ "server/wrangler.jsonc": '{ "secrets": { "required": ["BETTER_AUTH_SECRET_2"] } }' }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("載っていないとして落ちること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /秘密の値 BETTER_AUTH_SECRET_2 が/);
    });
  });

  describe("名前が鍵の表の節の外にだけあるとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({
        "server/wrangler.jsonc": '{ "secrets": { "required": ["OUTSIDE_KEY", "OUTSIDE_PREFIX_A", "LATER_KEY"] } }',
      }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("名前と、名前の頭の * のどちらも載っていないとして落ちること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /秘密の値 OUTSIDE_KEY が/);
      assert.match(result.stderr, /秘密の値 OUTSIDE_PREFIX_A が/);
      assert.match(result.stderr, /秘密の値 LATER_KEY が/);
    });
  });

  describe("文書に鍵の表の見出しが無いとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({ "docs/agents/production-incidents.md": "| `BETTER_AUTH_SECRET` | Worker |\n" }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("見出しが無いと言って落ちること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /見出し「## 鍵が漏れたとき」が無い/);
    });
  });

  describe("どれも表に載っているとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({
        "server/wrangler.jsonc":
          '{ "secrets": { "required": ["BETTER_AUTH_SECRET"] }, "env": { "production": { "secrets": { "required": ["BETTER_AUTH_SECRET"] } } } }',
        ".github/workflows/a.yml":
          "env:\n  A: ${{ secrets.CLOUDFLARE_API_TOKEN }}\n  B: ${{ secrets.NU_TORI_ASC_KEY_ID }}\n  C: ${{ secrets.GITHUB_TOKEN }}\n",
      }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("通ること", () => {
      assert.equal(result.status, 0, result.stderr);
    });
  });
});
