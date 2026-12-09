"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { join } = require("node:path");
const { describe, it } = require("node:test");
const { bundleIdProblems, projectFileListProblems, screenNameProblems, mapProblems } = require("./ios-contracts");

const project = (...ids) => ids.map((id) => `\t\t\t\tPRODUCT_BUNDLE_IDENTIFIER = "${id}";\n`).join("");
const wrangler = (...ids) => ids.map((id) => `    "APPLE_BUNDLE_ID": "${id}",\n`).join("");
const listingScene = (...names) =>
  `enum ListingScene: String, CaseIterable {\n${names.map((name, i) => `    case s${i} = "${name}"\n`).join("")}\n    @MainActor func launch() -> XCUIApplication {\n        switch self {\n        case .s0:\n            open(api: "x")\n        }\n    }\n}\n`;
const rawScreens = (...names) => `type RawScreenName =\n${names.map((name) => `  | "${name}"`).join("\n")};\n`;

describe("アプリのプロジェクトとほかの置き場との約束", () => {
  describe("Bundle ID", () => {
    it("アプリと aud が app.nu-tori なら通ること", () => {
      const problems = bundleIdProblems(
        project("app.nu-tori", "app.nu-tori", "app.nu-tori.ui-tests", "app.nu-tori.tests"),
        wrangler("app.nu-tori", "app.nu-tori"),
      );
      assert.deepEqual(problems, []);
    });

    it("アプリの Bundle ID を変えると、変えないよう言って落ちること", () => {
      const problems = bundleIdProblems(project("app.nu-tori.new"), wrangler("app.nu-tori"));
      assert.equal(problems.length, 1);
      assert.match(problems[0], /app\.nu-tori\.new.*変えない/);
    });

    it("サーバーの aud だけを変えると落ちること", () => {
      const problems = bundleIdProblems(project("app.nu-tori"), wrangler("app.nu-tori", "app.other"));
      assert.equal(problems.length, 1);
      assert.match(problems[0], /APPLE_BUNDLE_ID が app\.other/);
    });
  });

  describe("project.pbxproj のファイルの一覧", () => {
    it("Swift のファイルが並んでいなければ通ること", () => {
      assert.deepEqual(projectFileListProblems("isa = PBXFileSystemSynchronizedRootGroup;\n"), []);
    });

    it("Swift のファイルを足すと、フォルダに置くだけにするよう言って落ちること", () => {
      const problems = projectFileListProblems(
        "\t\tAB12 /* Foo.swift in Sources */ = {isa = PBXBuildFile; fileRef = CD34 /* Foo.swift */; };\n\t\t\t\tAB12 /* Foo.swift in Sources */,\n",
      );
      assert.equal(problems.length, 1);
      assert.match(problems[0], /Foo\.swift.*フォルダに置くだけ/);
    });
  });

  describe("見本の場面の名前", () => {
    it("両方が同じ名前を並べていれば通ること", () => {
      assert.deepEqual(screenNameProblems(listingScene("step-weigh", "dish"), rawScreens("dish", "step-weigh")), []);
    });

    it("場面にだけ足すと落ちること", () => {
      const problems = screenNameProblems(listingScene("step-weigh", "new-screen"), rawScreens("step-weigh"));
      assert.equal(problems.length, 1);
      assert.match(problems[0], /new-screen は .*ListingScene\.swift にあり/);
    });

    it("site にだけ足すと落ちること", () => {
      const problems = screenNameProblems(listingScene("step-weigh"), rawScreens("step-weigh", "new-screen"));
      assert.equal(problems.length, 1);
      assert.match(problems[0], /new-screen は .*RawScreenName にあり/);
    });
  });

  describe("verify-ios の地図が指す UI テスト", () => {
    const source = "final class RecordWeightUITests: XCTestCase {\n    func test_記録できること() {}\n}\n";

    it("あるクラスとメソッドを指していれば通ること", () => {
      const map = { "a.md": "`$S/ui-test.sh RecordWeightUITests` の `test_記録できること`。" };
      assert.deepEqual(mapProblems(map, source), []);
    });

    it("無いクラスを指すと、地図を直すよう言って落ちること", () => {
      const problems = mapProblems({ "a.md": "`$S/ui-test.sh RecordWeightUITests RenamedUITests`" }, source);
      assert.equal(problems.length, 1);
      assert.match(problems[0], /a\.md: UI テストのクラス RenamedUITests が.*地図の行も直す/);
    });

    it("無いメソッドを指すと落ちること", () => {
      const problems = mapProblems({ "a.md": "`$S/ui-test.sh RecordWeightUITests` の `test_消えたこと`" }, source);
      assert.equal(problems.length, 1);
      assert.match(problems[0], /test_消えたこと/);
    });
  });

  it("このリポジトリが約束を守っていること", () => {
    const result = spawnSync(process.execPath, [join(__dirname, "ios-contracts"), join(__dirname, "..")], {
      encoding: "utf8",
    });
    assert.equal(result.stderr, "");
    assert.equal(result.status, 0);
  });
});
