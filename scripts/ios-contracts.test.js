"use strict";

const assert = require("node:assert/strict");
const { describe, it, before } = require("node:test");
const {
  bundleIdProblems,
  projectFileListProblems,
  screenNameProblems,
  missingUiTestsInVerifyIosMap,
  uiTestsAbsentFromVerifyIosMap,
} = require("./ios-contracts");

const project = (...ids) => ids.map((id) => `\t\t\t\tPRODUCT_BUNDLE_IDENTIFIER = "${id}";\n`).join("");
const wrangler = (...ids) => ids.map((id) => `    "APPLE_BUNDLE_ID": "${id}",\n`).join("");
const listingScene = (...names) =>
  `enum ListingScene: String, CaseIterable {\n${names.map((name, i) => `    case s${i} = "${name}"\n`).join("")}\n    @MainActor func launch() -> XCUIApplication {\n        switch self {\n        case .s0:\n            open(api: "x")\n        }\n    }\n}\n`;
const rawScreens = (...names) => `type RawScreenName =\n${names.map((name) => `  | "${name}"`).join("\n")};\n`;
const uiTestSource = "final class RecordWeightUITests: XCTestCase {\n    func test_記録できること() {}\n}\n";

describe("アプリのプロジェクトとほかの置き場との約束", () => {
  describe("Bundle ID", () => {
    describe("アプリと aud が app.nu-tori のとき", () => {
      let problems;
      before(() => {
        problems = bundleIdProblems(
          project(
            "app.nu-tori",
            "app.nu-tori",
            "app.nu-tori.ui-tests",
            "app.nu-tori.tests",
            "app.nu-tori.widget",
          ),
          wrangler("app.nu-tori", "app.nu-tori"),
        );
      });

      it("何も言わないこと", () => {
        assert.deepEqual(problems, []);
      });
    });

    describe("アプリの Bundle ID を変えたとき", () => {
      let problems;
      before(() => {
        problems = bundleIdProblems(project("app.nu-tori.new"), wrangler("app.nu-tori"));
      });

      it("変えないよう言うこと", () => {
        assert.equal(problems.length, 1);
        assert.match(problems[0], /app\.nu-tori\.new.*変えない/);
      });
    });

    describe("サーバーの aud だけを変えたとき", () => {
      let problems;
      before(() => {
        problems = bundleIdProblems(project("app.nu-tori"), wrangler("app.nu-tori", "app.other"));
      });

      it("変えた aud を言うこと", () => {
        assert.equal(problems.length, 1);
        assert.match(problems[0], /APPLE_BUNDLE_ID が app\.other/);
      });
    });
  });

  describe("project.pbxproj のファイルの一覧", () => {
    describe("Swift のファイルが並んでいないとき", () => {
      let problems;
      before(() => {
        problems = projectFileListProblems("isa = PBXFileSystemSynchronizedRootGroup;\n");
      });

      it("何も言わないこと", () => {
        assert.deepEqual(problems, []);
      });
    });

    describe("Swift のファイルを足したとき", () => {
      let problems;
      before(() => {
        problems = projectFileListProblems(
          "\t\tAB12 /* Foo.swift in Sources */ = {isa = PBXBuildFile; fileRef = CD34 /* Foo.swift */; };\n\t\t\t\tAB12 /* Foo.swift in Sources */,\n",
        );
      });

      it("フォルダに置くだけにするよう言うこと", () => {
        assert.equal(problems.length, 1);
        assert.match(problems[0], /Foo\.swift.*フォルダに置くだけ/);
      });
    });
  });

  describe("見本の場面の名前", () => {
    describe("両方が同じ名前を並べているとき", () => {
      let problems;
      before(() => {
        problems = screenNameProblems(listingScene("step-weigh", "dish"), rawScreens("dish", "step-weigh"));
      });

      it("何も言わないこと", () => {
        assert.deepEqual(problems, []);
      });
    });

    describe("場面にだけ足したとき", () => {
      let problems;
      before(() => {
        problems = screenNameProblems(listingScene("step-weigh", "new-screen"), rawScreens("step-weigh"));
      });

      it("場面にだけある名前を言うこと", () => {
        assert.equal(problems.length, 1);
        assert.match(problems[0], /new-screen は .*ListingScene\.swift にあり/);
      });
    });

    describe("site にだけ足したとき", () => {
      let problems;
      before(() => {
        problems = screenNameProblems(listingScene("step-weigh"), rawScreens("step-weigh", "new-screen"));
      });

      it("site にだけある名前を言うこと", () => {
        assert.equal(problems.length, 1);
        assert.match(problems[0], /new-screen は .*RawScreenName にあり/);
      });
    });
  });

  describe("verify-ios の地図が指す UI テスト", () => {
    describe("あるクラスとメソッドを指すとき", () => {
      let problems;
      before(() => {
        problems = missingUiTestsInVerifyIosMap({ "a.md": "`$S/ui-test.sh RecordWeightUITests` の `test_記録できること`。" }, uiTestSource);
      });

      it("何も言わないこと", () => {
        assert.deepEqual(problems, []);
      });
    });

    describe("無いクラスを指すとき", () => {
      let problems;
      before(() => {
        problems = missingUiTestsInVerifyIosMap({ "a.md": "`$S/ui-test.sh RecordWeightUITests RenamedUITests`" }, uiTestSource);
      });

      it("無いクラスと、地図を直すことを言うこと", () => {
        assert.equal(problems.length, 1);
        assert.match(problems[0], /a\.md: UI テストのクラス RenamedUITests が.*地図の行も直す/);
      });
    });

    describe("無いメソッドを指すとき", () => {
      let problems;
      before(() => {
        problems = missingUiTestsInVerifyIosMap({ "a.md": "`$S/ui-test.sh RecordWeightUITests` の `test_消えたこと`" }, uiTestSource);
      });

      it("無いメソッドを言うこと", () => {
        assert.equal(problems.length, 1);
        assert.match(problems[0], /test_消えたこと/);
      });
    });

    describe("UI テストのクラスがどれかのファイルにあるとき", () => {
      let problems;
      before(() => {
        problems = uiTestsAbsentFromVerifyIosMap({ "a.md": "", "b.md": "`$S/ui-test.sh RecordWeightUITests`" }, uiTestSource);
      });

      it("何も言わないこと", () => {
        assert.deepEqual(problems, []);
      });
    });

    describe("名前が続きだけ違うクラスしか地図に無いとき", () => {
      let problems;
      before(() => {
        problems = uiTestsAbsentFromVerifyIosMap({ "a.md": "`$S/ui-test.sh CorrectRecordWeightUITests`" }, uiTestSource);
      });

      it("地図に無いクラスと、行を足すことを言うこと", () => {
        assert.equal(problems.length, 1);
        assert.match(problems[0], /RecordWeightUITests が.*行を足す/);
      });
    });
  });
});
