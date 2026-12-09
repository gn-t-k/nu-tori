"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { describe, it, before, after } = require("node:test");

const SERVER = {
  packageManager: "pnpm@12.6.0",
  dependencies: { hono: "4.13.19", "@praha/byethrow": "0.13.0" },
  devDependencies: { typescript: "7.0.2", "@praha/byethrow-oxlint": "0.13.0" },
};
const SITE = { packageManager: "pnpm@12.6.0", dependencies: { hono: "4.13.19" }, devDependencies: { typescript: "7.0.2" } };

const run = ({ server = SERVER, site = SITE, serverNode = "26.12.1", siteNode = "26.12.1" } = {}) => {
  const root = mkdtempSync(join(tmpdir(), "package-versions-"));
  for (const [name, manifest, node] of [
    ["server", server, serverNode],
    ["site", site, siteNode],
  ]) {
    mkdirSync(join(root, name));
    writeFileSync(join(root, name, "package.json"), JSON.stringify(manifest));
    writeFileSync(join(root, name, ".node-version"), `${node}\n`);
  }
  const result = spawnSync(process.execPath, [join(__dirname, "package-versions"), root], { encoding: "utf8" });
  return { root, result };
};

describe("server と site の依存と Node・pnpm の版がそろっているか", () => {
  describe("そろっているとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run());
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("通すこと", () => {
      assert.equal(result.status, 0, result.stderr);
    });
  });

  describe("片方にだけある依存があるとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({ site: { ...SITE, dependencies: { ...SITE.dependencies, astro: "6.0.0" } } }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("比べずに通すこと", () => {
      assert.equal(result.status, 0, result.stderr);
    });
  });

  describe("両方にある依存の版が違うとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({ site: { ...SITE, dependencies: { hono: "4.13.20" } } }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("依存の名前と両方の版を出して落とすこと", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /package\.json の hono: server は 4\.13\.19、site は 4\.13\.20/u);
    });
  });

  describe("Node の版が違うとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({ siteNode: "26.13.0" }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("両方の版を出して落とすこと", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /\.node-version: server は 26\.12\.1、site は 26\.13\.0/u);
    });
  });

  describe("pnpm の版が違うとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({ site: { ...SITE, packageManager: "pnpm@12.7.0" } }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("両方の版を出して落とすこと", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /packageManager: server は pnpm@12\.6\.0、site は pnpm@12\.7\.0/u);
    });
  });

  describe("@praha/byethrow の一族の版が違うとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({ server: { ...SERVER, devDependencies: { ...SERVER.devDependencies, "@praha/byethrow-oxlint": "0.14.0" } } }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("一族の版を並べて落とすこと", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /server\/package\.json: @praha\/byethrow@0\.13\.0、@praha\/byethrow-oxlint@0\.14\.0/u);
    });
  });
});
