"use strict";

const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { describe, it, before, beforeEach, after } = require("node:test");

const MERGE_TIER = join(__dirname, "merge-tier");

const judge = (lines) => {
  const result = spawnSync(process.execPath, [MERGE_TIER, "--stdin"], {
    input: lines.length === 0 ? "" : `${lines.join("\n")}\n`,
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  return { verdict: result.stdout.split("\n")[0], stdout: result.stdout };
};

const createRepoChangingProject = ({ version, packageVersion }) => {
  const repo = mkdtempSync(join(tmpdir(), "merge-tier-"));
  const git = (...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: repo });
  const project = join(repo, "ios/NuTori.xcodeproj/project.pbxproj");
  const write = (values) =>
    writeFileSync(
      project,
      `\t\t\t\tMARKETING_VERSION = ${values.version};\n\t\t\t\tversion = ${values.packageVersion};\n\t\t\t\tMARKETING_VERSION = ${values.version};\n`,
    );
  git("init", "-q", "-b", "main");
  mkdirSync(join(repo, "ios/NuTori.xcodeproj"), { recursive: true });
  write({ version: "1.2.1", packageVersion: "3.98.2" });
  git("add", ".");
  git("commit", "-q", "-m", "a");
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  git("checkout", "-q", "-b", "work");
  write({ version, packageVersion });
  git("commit", "-q", "-am", "b");
  return repo;
};

describe("差分のパスから merge のフェーズを決めること", () => {
  let lines;

  describe("フェーズ1と返すとき", () => {
    describe("エージェントが読む文書だけのとき", () => {
      beforeEach(() => {
        lines = ["M\tdocs/agents/sync.md", "M\tserver/AGENTS.md"];
      });

      it("フェーズ1と返すこと", () => {
        assert.equal(judge(lines).verdict, "フェーズ1");
      });
    });

    describe("テストのファイルを足すだけのとき", () => {
      beforeEach(() => {
        lines = [
          "A\tserver/src/meal/meal-total.test.ts",
          "A\tserver/src/meal/testing/meal-fixture.ts",
          "A\tios/NuToriCore/Tests/NuToriCoreTests/Meal/MealTotalTests.swift",
          "A\tios/NuToriUITests/MealUITests.swift",
          "A\tsite/src/landing.test.tsx",
        ];
      });

      it("フェーズ1と返すこと", () => {
        assert.equal(judge(lines).verdict, "フェーズ1");
      });
    });

    describe("scripts/ と CI と道具だけのとき", () => {
      beforeEach(() => {
        lines = [
          "M\tscripts/finance",
          "A\tscripts/posthog-query.test.js",
          "M\t.github/workflows/lock-conversations.yml",
          "M\t.agents/skills/verify-server/scripts/start",
          "M\t.mcp.json",
        ];
      });

      it("フェーズ1と返すこと", () => {
        assert.equal(judge(lines).verdict, "フェーズ1");
      });
    });
  });

  describe("フェーズ2と返すとき", () => {
    describe("サーバーの TypeScript とアプリの Swift だけのとき", () => {
      beforeEach(() => {
        lines = [
          "M\tserver/src/meal/meal-total.ts",
          "A\tserver/src/meal/compose-meal-total.ts",
          "M\tios/NuTori/Meal/MealScreen.swift",
          "M\tios/NuToriCore/Sources/NuToriCore/Meal/MealTotal.swift",
        ];
      });

      it("フェーズ2と返すこと", () => {
        assert.equal(judge(lines).verdict, "フェーズ2");
      });

      it("フェーズ2の条件の置き場を指すこと", () => {
        assert.match(judge(lines).stdout, /docs\/agents\/review\.md の「フェーズ2」/);
      });
    });

    describe("プロダクトのコードと、フェーズ1に当たるものを一緒に変えたとき", () => {
      beforeEach(() => {
        lines = ["M\tserver/src/meal/meal-total.ts", "A\tserver/src/meal/meal-total.test.ts", "M\tdocs/agents/sync.md"];
      });

      it("フェーズ2と返すこと", () => {
        assert.equal(judge(lines).verdict, "フェーズ2");
      });
    });
  });

  describe("マージ先のブランチを渡したとき", () => {
    let repo;
    before(() => {
      repo = mkdtempSync(join(tmpdir(), "merge-tier-"));
      const git = (...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: repo });
      git("init", "-q", "-b", "main");
      writeFileSync(join(repo, "README.md"), "a\n");
      git("add", ".");
      git("commit", "-q", "-m", "a");
      git("update-ref", "refs/remotes/origin/main", "HEAD");
      git("checkout", "-q", "-b", "work");
      mkdirSync(join(repo, "site/src"), { recursive: true });
      writeFileSync(join(repo, "site/src/a.ts"), "export {};\n");
      git("add", ".");
      git("commit", "-q", "-m", "b");
    });
    after(() => rmSync(repo, { recursive: true, force: true }));

    it("origin のマージ先から分かれたあとの差分で決めること", () => {
      const result = spawnSync(process.execPath, [MERGE_TIER, "main"], { cwd: repo, encoding: "utf8" });
      assert.equal(result.stdout, "待つ\n  A\tsite/src/a.ts\tフェーズ1・フェーズ2に当たらない\n");
    });
  });

  describe("版の番号を上げるとき", () => {
    describe("project.pbxproj の MARKETING_VERSION の行だけを変えたとき", () => {
      let repo;
      before(() => {
        repo = createRepoChangingProject({ version: "1.3.0", packageVersion: "3.98.2" });
      });
      after(() => rmSync(repo, { recursive: true, force: true }));

      it("版の番号だけを理由に、フェーズ1と返すこと", () => {
        const result = spawnSync(process.execPath, [MERGE_TIER], { cwd: repo, encoding: "utf8" });
        assert.equal(result.stdout, "フェーズ1\n  M\tios/NuTori.xcodeproj/project.pbxproj\t版の番号だけ\n");
      });
    });

    describe("project.pbxproj のほかの行も変えたとき", () => {
      let repo;
      before(() => {
        repo = createRepoChangingProject({ version: "1.3.0", packageVersion: "4.5.1" });
      });
      after(() => rmSync(repo, { recursive: true, force: true }));

      it("待つと返すこと", () => {
        const result = spawnSync(process.execPath, [MERGE_TIER], { cwd: repo, encoding: "utf8" });
        assert.equal(result.stdout.split("\n")[0], "待つ");
      });
    });

    describe("標準入力で渡したとき", () => {
      beforeEach(() => {
        lines = ["M\tios/NuTori.xcodeproj/project.pbxproj"];
      });

      it("待つと返すこと", () => {
        assert.equal(judge(lines).verdict, "待つ");
      });
    });
  });

  describe("一覧を求めたとき", () => {
    it("フェーズ1・フェーズ2に入れないパスを、ゲートごとに出すこと", () => {
      const result = spawnSync(process.execPath, [MERGE_TIER, "--list"], { encoding: "utf8" });
      assert.match(result.stdout, /^- 検査を決めるもの: .*`scripts\/check`/m);
    });

    it("フェーズ2だけに入れないパスも出すこと", () => {
      const result = spawnSync(process.execPath, [MERGE_TIER, "--list"], { encoding: "utf8" });
      assert.match(result.stdout, /^- API の境目（フェーズ2だけ）: .*`server\/src\/\*\/http\/`/m);
    });

    it("ゲートごとに、入れない理由を次の行に出すこと", () => {
      const result = spawnSync(process.execPath, [MERGE_TIER, "--list"], { encoding: "utf8" });
      const lines = result.stdout.trimEnd().split("\n");
      assert.deepEqual(
        lines
          .filter((_, index) => index % 2 === 1)
          .filter((line) => !/^ {2}- \S/.test(line) || line === "  - undefined"),
        [],
      );
    });

  });

  describe("調べものだけのとき", () => {
    beforeEach(() => {
      lines = ["A\tdocs/research/sqlite-limits.md"];
    });

    it("調べものと返すこと", () => {
      assert.equal(judge(lines).verdict, "調べもの");
    });

    it("今の決まりの置き場を指すこと", () => {
      assert.match(judge(lines).stdout, /docs\/agents\/issue-tracker\.md の「調べもののチケットを終える」/);
    });
  });

  describe("待つと返すとき", () => {
    describe("フェーズ2の外のプロダクトのコードに触るとき", () => {
      beforeEach(() => {
        lines = ["M\tserver/src/meal/meal-total.ts", "M\tsite/src/pages/privacy-page.tsx"];
      });

      it("待つと返すこと", () => {
        assert.equal(judge(lines).verdict, "待つ");
      });

      it("待つ理由になったパスに理由を添えること", () => {
        assert.match(judge(lines).stdout, /^ {2}M\tsite\/src\/pages\/privacy-page\.tsx\tフェーズ1・フェーズ2に当たらない$/m);
      });
    });

    describe("API の形に触るとき", () => {
      beforeEach(() => {
        lines = ["M\tserver/src/meal/meal-total.ts", "M\tserver/openapi.json"];
      });

      it("待つと返すこと", () => {
        assert.equal(judge(lines).verdict, "待つ");
      });
    });

    describe("DB の移行を足すとき", () => {
      beforeEach(() => {
        lines = ["M\tserver/src/meal/meal-total.ts", "A\tserver/durable-object-migrations/0015_example.sql"];
      });

      it("待つと返すこと", () => {
        assert.equal(judge(lines).verdict, "待つ");
      });
    });

    describe("端末とサーバーの決めごとに触るとき", () => {
      beforeEach(() => {
        lines = ["M\tserver/src/meal/meal-total.ts", "M\tshared/pace.json"];
      });

      it("待つと返すこと", () => {
        assert.equal(judge(lines).verdict, "待つ");
      });
    });

    describe("画像と色に触るとき", () => {
      beforeEach(() => {
        lines = ["M\tserver/src/meal/meal-total.ts", "M\tios/NuTori/Assets.xcassets/Protein.colorset/Contents.json"];
      });

      it("待つと返すこと", () => {
        assert.equal(judge(lines).verdict, "待つ");
      });
    });

    describe("サーバーの受け口に触るとき", () => {
      beforeEach(() => {
        lines = ["M\tserver/src/meal/http/meal-http-kind.ts"];
      });

      it("どのゲートかを理由に添えて待つと返すこと", () => {
        assert.match(judge(lines).stdout, /^待つ\n.*（API の境目）$/m);
      });
    });

    describe("アプリの API のつなぎに触るとき", () => {
      beforeEach(() => {
        lines = ["M\tios/NuToriCore/Sources/NuToriAPI/RecordKindWireCoding.swift"];
      });

      it("どのゲートかを理由に添えて待つと返すこと", () => {
        assert.match(judge(lines).stdout, /^待つ\n.*（API の境目）$/m);
      });
    });

    describe("テストのための偽物を書き換えるとき", () => {
      beforeEach(() => {
        lines = ["M\tserver/src/observability/capture-exception.mock.ts"];
      });

      it("待つと返すこと", () => {
        assert.equal(judge(lines).verdict, "待つ");
      });
    });

    describe("UI テストの場面を書き換えるとき", () => {
      beforeEach(() => {
        lines = ["M\tios/NuTori/UITesting/UITestScenario.swift"];
      });

      it("待つと返すこと", () => {
        assert.equal(judge(lines).verdict, "待つ");
      });
    });

    describe("LLM への指示に触るとき", () => {
      beforeEach(() => {
        lines = ["M\tserver/src/reply/durable-object/create-conversation-provider/create-reply-instructions.ts"];
      });

      it("どのゲートかを理由に添えて待つと返すこと", () => {
        assert.equal(
          judge(lines).stdout,
          "待つ\n  M\tserver/src/reply/durable-object/create-conversation-provider/create-reply-instructions.ts\tフェーズ2に入れないもの（LLM への指示・文脈・要求）\n",
        );
      });
    });

    describe("LLM に渡す文脈の文面を組むところに触るとき", () => {
      beforeEach(() => {
        lines = ["M\tserver/src/reply/domain/render-reply-context/render-reply-context.ts"];
      });

      it("待つと返すこと", () => {
        assert.equal(judge(lines).verdict, "待つ");
      });
    });

    describe("評価と同じ決まりを使うところに触るとき", () => {
      beforeEach(() => {
        lines = ["M\tserver/src/reply/domain/list-referable-meal-ids.ts"];
      });

      it("待つと返すこと", () => {
        assert.equal(judge(lines).verdict, "待つ");
      });
    });

    describe("既存のテストを書き換えるとき", () => {
      beforeEach(() => {
        lines = ["M\tserver/src/meal/meal-total.ts", "M\tserver/src/meal/meal-total.test.ts"];
      });

      it("待つと返すこと", () => {
        assert.equal(judge(lines).verdict, "待つ");
      });
    });

    describe("既存のテストを消すとき", () => {
      beforeEach(() => {
        lines = ["D\tios/NuToriUITests/MealUITests.swift"];
      });

      it("待つと返すこと", () => {
        assert.equal(judge(lines).verdict, "待つ");
      });
    });

    describe("検査を決めるものに触るとき", () => {
      beforeEach(() => {
        lines = ["M\tscripts/check"];
      });

      it("どのゲートかを理由に添えて待つと返すこと", () => {
        assert.equal(judge(lines).stdout, "待つ\n  M\tscripts/check\tフェーズ1・フェーズ2に入れないもの（検査を決めるもの）\n");
      });
    });

    describe("照合を決めるものに触るとき", () => {
      beforeEach(() => {
        lines = ["M\t.claude/agents/preferences-review.md"];
      });

      it("どのゲートかを理由に添えて待つと返すこと", () => {
        assert.match(judge(lines).stdout, /^待つ\n.*（照合を決めるもの）$/m);
      });
    });

    describe("外から取り込んだスキルだけに触るとき", () => {
      beforeEach(() => {
        lines = ["M\t.agents/skills/wizard/template.sh"];
      });

      it("理由を添えて待つと返すこと", () => {
        assert.equal(judge(lines).stdout, "待つ\n  M\t.agents/skills/wizard/template.sh\t外から取り込んだスキル\n");
      });
    });

    describe("照合が照らす決まりを書いた文書に触るとき", () => {
      beforeEach(() => {
        lines = ["M\tdocs/agents/privacy.md"];
      });

      it("どのゲートかを理由に添えて待つと返すこと", () => {
        assert.match(judge(lines).stdout, /^待つ\n.*（照合が照らす決まりを書いた文書）$/m);
      });
    });

    describe("ルートの AGENTS.md に触るとき", () => {
      beforeEach(() => {
        lines = ["M\tAGENTS.md"];
      });

      it("観測の決まりがあるので、照合が照らす決まりを書いた文書として待つと返すこと", () => {
        assert.match(judge(lines).stdout, /^待つ\n.*（照合が照らす決まりを書いた文書）$/m);
      });
    });

    describe("merge を決めるものに触るとき", () => {
      beforeEach(() => {
        lines = ["M\t.claude/settings.json"];
      });

      it("どのゲートかを理由に添えて待つと返すこと", () => {
        assert.match(judge(lines).stdout, /^待つ\n.*（merge を決めるもの）$/m);
      });
    });

    describe("壊れたら気づく道具に触るとき", () => {
      beforeEach(() => {
        lines = ["M\t.github/workflows/ios-ui-test.yml"];
      });

      it("どのゲートかを理由に添えて待つと返すこと", () => {
        assert.match(judge(lines).stdout, /^待つ\n.*（壊れたら気づく道具）$/m);
      });
    });

    describe("本番へ出すものに触るとき", () => {
      beforeEach(() => {
        lines = ["M\t.github/workflows/deploy-worker.yml"];
      });

      it("どのゲートかを理由に添えて待つと返すこと", () => {
        assert.match(judge(lines).stdout, /^待つ\n.*（本番へ出すもの）$/m);
      });
    });

    describe("覆しにくい決定にほかの文書と一緒に触るとき", () => {
      beforeEach(() => {
        lines = ["M\tdocs/agents/sync.md", "A\tdocs/adr/0030-example.md"];
      });

      it("待つと返すこと", () => {
        assert.equal(judge(lines).verdict, "待つ");
      });
    });

    describe("調べものとほかのものを一緒に変えたとき", () => {
      beforeEach(() => {
        lines = ["A\tdocs/research/sqlite-limits.md", "M\tdocs/agents/sync.md"];
      });

      it("待つと返すこと", () => {
        assert.equal(judge(lines).verdict, "待つ");
      });
    });

    describe("差分が無いとき", () => {
      beforeEach(() => {
        lines = [];
      });

      it("待つと返すこと", () => {
        assert.equal(judge(lines).stdout, "待つ\n  差分が無い\n");
      });
    });
  });
});
