"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { join } = require("node:path");
const { describe, it, before } = require("node:test");

const pickTargets = (path) => spawnSync(join(__dirname, "check"), ["--pick-targets"], { input: `${path}\n`, encoding: "utf8" });

describe("scripts/check --pick-targets", () => {
  describe("scripts を選ぶとき", () => {
    describe("エージェントが読む文書が変わったとき", () => {
      let result;
      before(() => {
        result = pickTargets("docs/agents/git.md");
      });

      it("scripts を選ぶこと", () => {
        assert.match(result.stdout, /^scripts=true$/m);
      });
    });

    describe("check.yml 以外のワークフローが変わったとき", () => {
      let result;
      before(() => {
        result = pickTargets(".github/workflows/deploy.yml");
      });

      it("scripts を選ぶこと", () => {
        assert.match(result.stdout, /^scripts=true$/m);
      });
    });

    describe("actionlint の設定が変わったとき", () => {
      let result;
      before(() => {
        result = pickTargets(".github/actionlint.yaml");
      });

      it("scripts を選ぶこと", () => {
        assert.match(result.stdout, /^scripts=true$/m);
      });
    });

    describe("dependabot.yml が変わったとき", () => {
      let result;
      before(() => {
        result = pickTargets(".github/dependabot.yml");
      });

      it("scripts を選ぶこと", () => {
        assert.match(result.stdout, /^scripts=true$/m);
      });
    });

    describe("ios/ci_scripts/ の下のシェルが変わったとき", () => {
      let result;
      before(() => {
        result = pickTargets("ios/ci_scripts/ci_post_xcodebuild.sh");
      });

      it("scripts を選ぶこと", () => {
        assert.match(result.stdout, /^scripts=true$/m);
      });
    });
  });

  describe("外食サーバーを選ぶとき", () => {
    describe("外食サーバーのファイルが変わったとき", () => {
      let result;
      before(() => {
        result = pickTargets("eating-out-server/src/index.ts");
      });

      it("eating-out-server を選び、名前の終わりが同じ server は選ばないこと", () => {
        assert.match(result.stdout, /^eating-out-server=true$/m);
        assert.match(result.stdout, /^server=false$/m);
      });
    });

    describe("外食サーバーが借りている Lint の規則が変わったとき", () => {
      let result;
      before(() => {
        result = pickTargets("server/oxlint-plugin.js");
      });

      it("eating-out-server も選ぶこと", () => {
        assert.match(result.stdout, /^eating-out-server=true$/m);
      });
    });

    describe("server のファイルだけが変わったとき", () => {
      let result;
      before(() => {
        result = pickTargets("server/src/index.ts");
      });

      it("eating-out-server を選ばないこと", () => {
        assert.match(result.stdout, /^eating-out-server=false$/m);
        assert.match(result.stdout, /^server=true$/m);
      });
    });
  });

  describe("scripts を選ばないとき", () => {
    describe("エージェントが読む文書でない文書だけが変わったとき", () => {
      let result;
      before(() => {
        result = pickTargets("README.md");
      });

      it("scripts を選ばないこと", () => {
        assert.match(result.stdout, /^scripts=false$/m);
      });
    });

    describe(".github/ のワークフローでない文書が変わったとき", () => {
      let result;
      before(() => {
        result = pickTargets(".github/pull_request_template.md");
      });

      it("scripts を選ばないこと", () => {
        assert.match(result.stdout, /^scripts=false$/m);
      });
    });
  });
});
