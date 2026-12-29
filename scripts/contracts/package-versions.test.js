"use strict";

const assert = require("node:assert/strict");
const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { describe, it, before, after } = require("node:test");
const { check } = require("./package-versions.js");

const SERVER = {
  packageManager: "pnpm@12.6.0",
  dependencies: { hono: "4.13.19", "@praha/byethrow": "0.13.0" },
  devDependencies: { typescript: "7.0.2", "@praha/byethrow-oxlint": "0.13.0" },
};
const SITE = { packageManager: "pnpm@12.6.0", dependencies: { hono: "4.13.19" }, devDependencies: { typescript: "7.0.2" } };

const EATING_OUT_SERVER = { packageManager: "pnpm@12.6.0", dependencies: { "@praha/byethrow": "0.13.0" }, devDependencies: { wrangler: "4.177.0" } };

const run = ({ server = SERVER, site = SITE, eatingOutServer = EATING_OUT_SERVER, pdfWorker, serverNode = "26.12.1", siteNode = "26.12.1" } = {}) => {
  const root = mkdtempSync(join(tmpdir(), "package-versions-"));
  for (const [name, manifest, node] of [
    ["server", server, serverNode],
    ["site", site, siteNode],
    ["eating-out-server", eatingOutServer, "26.12.1"],
  ]) {
    mkdirSync(join(root, name));
    writeFileSync(join(root, name, "package.json"), JSON.stringify(manifest));
    writeFileSync(join(root, name, ".node-version"), `${node}\n`);
  }
  if (pdfWorker !== undefined) {
    mkdirSync(join(root, "eating-out-server/pdf-worker"));
    writeFileSync(join(root, "eating-out-server/pdf-worker/package.json"), JSON.stringify(pdfWorker));
  }
  return { root, problems: check(root) };
};

describe("server と site と eating-out-server の依存と Node・pnpm の版がそろっているか", () => {
  describe("そろっているとき", () => {
    let root;
    let problems;
    before(() => {
      ({ root, problems } = run());
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("通すこと", () => {
      assert.deepEqual(problems, []);
    });
  });

  describe("片方にだけある依存があるとき", () => {
    let root;
    let problems;
    before(() => {
      ({ root, problems } = run({ site: { ...SITE, dependencies: { ...SITE.dependencies, astro: "6.0.0" } } }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("比べずに通すこと", () => {
      assert.deepEqual(problems, []);
    });
  });

  describe("両方にある依存の版が違うとき", () => {
    let root;
    let problems;
    before(() => {
      ({ root, problems } = run({ site: { ...SITE, dependencies: { hono: "4.13.20" } } }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("依存の名前と両方の版を出して落とすこと", () => {
      assert.notDeepEqual(problems, []);
      assert.match(problems.join("\n"), /package\.json の hono: server は 4\.13\.19、site は 4\.13\.20/u);
    });
  });

  describe("server と eating-out-server の両方にある依存の版が違うとき", () => {
    let root;
    let problems;
    before(() => {
      ({ root, problems } = run({ eatingOutServer: { ...EATING_OUT_SERVER, devDependencies: { typescript: "7.0.3" } } }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("持っているパッケージの版を並べて落とすこと", () => {
      assert.notDeepEqual(problems, []);
      assert.match(problems.join("\n"), /package\.json の typescript: server は 7\.0\.2、site は 7\.0\.2、eating-out-server は 7\.0\.3/u);
    });
  });

  describe("下の Worker の依存の版が、もう片方と違うとき", () => {
    let root;
    let problems;
    before(() => {
      ({ root, problems } = run({ pdfWorker: { dependencies: { hono: "4.13.20" } } }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("Worker の名前と版を出して落とすこと", () => {
      assert.notDeepEqual(problems, []);
      assert.match(problems.join("\n"), /package\.json の hono: server は 4\.13\.19、site は 4\.13\.19、eating-out-server\/pdf-worker は 4\.13\.20/u);
    });
  });

  describe("Node の版が違うとき", () => {
    let root;
    let problems;
    before(() => {
      ({ root, problems } = run({ siteNode: "26.13.0" }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("両方の版を出して落とすこと", () => {
      assert.notDeepEqual(problems, []);
      assert.match(problems.join("\n"), /\.node-version: server は 26\.12\.1、site は 26\.13\.0/u);
    });
  });

  describe("pnpm の版が違うとき", () => {
    let root;
    let problems;
    before(() => {
      ({ root, problems } = run({ site: { ...SITE, packageManager: "pnpm@12.7.0" } }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("両方の版を出して落とすこと", () => {
      assert.notDeepEqual(problems, []);
      assert.match(problems.join("\n"), /packageManager: server は pnpm@12\.6\.0、site は pnpm@12\.7\.0/u);
    });
  });

  describe("@praha/byethrow の一族の版が違うとき", () => {
    let root;
    let problems;
    before(() => {
      ({ root, problems } = run({ server: { ...SERVER, devDependencies: { ...SERVER.devDependencies, "@praha/byethrow-oxlint": "0.14.0" } } }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("一族の版を並べて落とすこと", () => {
      assert.notDeepEqual(problems, []);
      assert.match(problems.join("\n"), /server\/package\.json: @praha\/byethrow@0\.13\.0、@praha\/byethrow-oxlint@0\.14\.0/u);
    });
  });
});
