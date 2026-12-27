"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join } = require("node:path");
const { describe, it, before, after } = require("node:test");

const run = (files) => {
  const site = mkdtempSync(join(tmpdir(), "site-sources-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(site, path)), { recursive: true });
    writeFileSync(join(site, path), text);
  }
  const result = spawnSync(process.execPath, [join(__dirname, "site-sources"), site], { encoding: "utf8" });
  return { site, result };
};

describe("site/ のソースの決まりを見る", () => {
  describe("ページにインラインの style があるとき", () => {
    let site;
    let result;
    before(() => {
      ({ site, result } = run({ "src/pages/a-page.tsx": '<p style="color: red">a</p>' }));
    });
    after(() => rmSync(site, { recursive: true, force: true }));

    it("直し方を出して落ちること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /^site\/src\/pages\/a-page\.tsx:1: インラインの style/m);
    });
  });

  describe("ページにインラインのスクリプトがあるとき", () => {
    let site;
    let result;
    before(() => {
      ({ site, result } = run({ "src/pages/a-page.tsx": "<script>alert(1)</script>" }));
    });
    after(() => rmSync(site, { recursive: true, force: true }));

    it("直し方を出して落ちること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /^site\/src\/pages\/a-page\.tsx:1: インラインのスクリプト/m);
    });
  });

  describe("実行される型のスクリプトがあるとき", () => {
    let site;
    let result;
    before(() => {
      ({ site, result } = run({ "src/pages/a-page.tsx": '<script type="module">a()</script>' }));
    });
    after(() => rmSync(site, { recursive: true, force: true }));

    it("直し方を出して落ちること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /インラインのスクリプト/);
    });
  });

  describe("public/ に、許したもののほかの JavaScript があるとき", () => {
    let site;
    let result;
    before(() => {
      ({ site, result } = run({ "public/other.js": "a()" }));
    });
    after(() => rmSync(site, { recursive: true, force: true }));

    it("直し方を出して落ちること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /^site\/public\/other\.js: /m);
    });
  });

  describe("掲載用のスクリーンショットのファイルが値を import するとき", () => {
    let site;
    let result;
    before(() => {
      ({ site, result } = run({ "src/app-store-screenshots.ts": 'import { a } from "./a.ts";\n' }));
    });
    after(() => rmSync(site, { recursive: true, force: true }));

    it("直し方を出して落ちること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /^site\/src\/app-store-screenshots\.ts:1: /m);
    });
  });

  describe("告知のファイルの名前に日が無いとき", () => {
    let site;
    let result;
    before(() => {
      ({ site, result } = run({ "src/announcements/outage.tsx": "export const announcement = {};" }));
    });
    after(() => rmSync(site, { recursive: true, force: true }));

    it("直し方を出して落ちること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /<出した日>-<英小文字の名前>\.tsx/);
    });
  });

  describe("告知を announcement の名前で出していないとき", () => {
    let site;
    let result;
    before(() => {
      ({ site, result } = run({ "src/announcements/2026-11-03-outage.tsx": "export const notice = {};" }));
    });
    after(() => rmSync(site, { recursive: true, force: true }));

    it("直し方を出して落ちること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /announcement の名前で読む/);
    });
  });

  describe("告知のファイルの名前の日と publishedOn が違うとき", () => {
    let site;
    let result;
    before(() => {
      ({ site, result } = run({ "src/announcements/2026-11-03-outage.tsx": 'export const announcement = { publishedOn: "2026-11-04" };' }));
    });
    after(() => rmSync(site, { recursive: true, force: true }));

    it("直し方を出して落ちること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /2026-11-03.*2026-11-04/);
    });
  });

  describe("テストが SELF を使うとき", () => {
    let site;
    let result;
    before(() => {
      ({ site, result } = run({ "src/a.test.ts": 'import { SELF } from "cloudflare:test";' }));
    });
    after(() => rmSync(site, { recursive: true, force: true }));

    it("直し方を出して落ちること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /^site\/src\/a\.test\.ts:1: SELF は/m);
    });
  });

  describe("決まりに沿うとき", () => {
    let site;
    let result;
    before(() => {
      ({ site, result } = run({
        "src/pages/a-page.tsx": '<p class="a">a</p>\n<script src="/landing-a.js" defer />\n<script type="application/json">{}</script>\n<script type={type}>{raw(x)}</script>',
        "src/site-layout.tsx": "<script\n  defer\n  src={url}\n/>",
        "src/a.test.ts": 'import { env } from "cloudflare:test";\nconst body = \'<p style="x">\';',
        "public/landing-a.js": "a()",
        "public/learn-calculator.js": "a()",
        "src/app-store-screenshots.ts": 'import type { A } from "./a.ts";\nexport const a = 1;\n',
        "src/announcements/2026-11-03-sync-outage.tsx": 'export const announcement: Announcement = { publishedOn: "2026-11-03" };',
      }));
    });
    after(() => rmSync(site, { recursive: true, force: true }));

    it("通ること", () => {
      assert.equal(result.status, 0, result.stderr);
    });
  });
});
