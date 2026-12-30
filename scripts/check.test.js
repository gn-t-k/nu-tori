"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join } = require("node:path");
const { describe, it, before, after } = require("node:test");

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

    describe("server のテストが型を借りている、外食サーバーの答えの形が変わったとき", () => {
      let result;
      before(() => {
        result = pickTargets("eating-out-server/src/domain/search-answer.ts");
      });

      it("server も選ぶこと", () => {
        assert.match(result.stdout, /^eating-out-server=true$/m);
        assert.match(result.stdout, /^server=true$/m);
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

const runWithFakeCommands = (commands, args) => {
  const root = mkdtempSync(join(tmpdir(), "check-"));
  const write = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  write("eating-out-server/package.json", "{}\n");
  write("eating-out-server/pnpm-workspace.yaml", "");
  mkdirSync(join(root, "scripts"));
  copyFileSync(join(__dirname, "check"), join(root, "scripts/check"));
  for (const [name, body] of Object.entries(commands)) {
    write(`bin/${name}`, `#!/usr/bin/env bash\n${body}\n`);
    chmodSync(join(root, "bin", name), 0o755);
  }
  const log = join(root, "contracts.log");
  const result = spawnSync(join(root, "scripts/check"), args, {
    encoding: "utf8",
    env: { ...process.env, PATH: `${join(root, "bin")}:${process.env.PATH}`, CONTRACTS_LOG: log },
  });
  const contractRuns = existsSync(log) ? readFileSync(log, "utf8").split("\n").filter((line) => line !== "").length : 0;
  return { root, result, contractRuns };
};

const LOG_CONTRACTS = '[[ "$1" != */scripts/contracts/run ]] || echo run >> "$CONTRACTS_LOG"';

describe("scripts/check とリポジトリの約束", () => {
  for (const target of ["ios", "server", "eating-out-server", "site", "scripts"]) {
    describe(`約束が守られていないまま ${target} を確かめるとき`, () => {
      let root;
      let result;
      before(() => {
        ({ root, result } = runWithFakeCommands({ node: "exit 1" }, [target]));
      });
      after(() => rmSync(root, { recursive: true, force: true }));

      it("ほかの確かめより先に、約束で落ちること", () => {
        const step = "リポジトリの約束（scripts/contracts/）が守られているか";
        assert.equal(result.stdout, `==> ${step}\nscripts/check: FAILED（${step}）\n`);
        assert.equal(result.status, 1);
      });
    });
  }

  describe("2つの対象を続けて確かめるとき", () => {
    let root;
    let result;
    let contractRuns;
    before(() => {
      ({ root, result, contractRuns } = runWithFakeCommands({ node: LOG_CONTRACTS, pnpm: "" }, ["eating-out-server", "eating-out-server", "--lint"]));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("約束は1回だけ当てて、最後まで通ること", () => {
      assert.match(result.stdout, /^scripts\/check: OK$/m);
      assert.equal(contractRuns, 1);
    });
  });

  describe("scripts/check だけを写した変更前のアプリで、PR に載せる画面を撮るとき", () => {
    let root;
    let result;
    let contractRuns;
    before(() => {
      ({ root, result, contractRuns } = runWithFakeCommands({ node: LOG_CONTRACTS, xcodebuild: "exit 1", xcrun: "exit 1" }, ["ios-pr-screens"]));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("約束を当てずに、アプリのビルドに進むこと", () => {
      assert.equal(contractRuns, 0);
      assert.match(result.stdout, /^==> アプリと UI テストのビルド$/m);
    });
  });
});

describe("scripts/check の終わりの行", () => {
  describe("確かめの途中で外から止められたとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = runWithFakeCommands({ node: 'kill -TERM "$PPID"' }, ["scripts"]));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("OK と言わず、止まった確かめを出して、シグナルで終わること", () => {
      const step = "リポジトリの約束（scripts/contracts/）が守られているか";
      assert.equal(result.stdout, `==> ${step}\nscripts/check: FAILED（${step}）\n`);
      assert.equal(result.signal, "SIGTERM");
    });
  });
});

describe("scripts/check --ui-test-classes", () => {
  describe("3つの組に分けたとき", () => {
    let shards;
    before(() => {
      shards = ["1/3", "2/3", "3/3"].map((shard) =>
        spawnSync(join(__dirname, "check"), ["--ui-test-classes", shard], { encoding: "utf8" }).stdout.trim().split("\n"),
      );
    });

    it("CI で回すどの UI テストのファイルのクラスも、ちょうど1つの組に入ること", () => {
      const expected = readdirSync(join(__dirname, "../ios/NuToriUITests"))
        .filter((file) => file.endsWith("UITests.swift") && !file.endsWith("OnDeviceUITests.swift"))
        .map((file) => file.replace(/\.swift$/, ""));
      assert.deepEqual(shards.flat().sort(), expected.sort());
    });
  });

  describe("組の番目が組の数を超えるとき", () => {
    it("何も出さずに、使い方の誤りで終わること", () => {
      const result = spawnSync(join(__dirname, "check"), ["--ui-test-classes", "4/3"], { encoding: "utf8" });
      assert.equal(result.stdout, "");
      assert.equal(result.status, 2);
    });
  });
});
