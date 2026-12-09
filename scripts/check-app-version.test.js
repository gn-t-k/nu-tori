// scripts/check-app-version の、版の番号の読み方と、審査に通った版との比べ方と、版の番号だけを変えた差分の見分け方を確かめる
"use strict";

const assert = require("node:assert/strict");
const { describe, it, before } = require("node:test");
const {
  readMarketingVersion,
  findBlockingApprovedVersion,
  compareVersions,
  isMarketingVersionOnlyDiff,
} = require("./check-app-version");
const { ExpectedFailure } = require("./expected-failure.js");

const project = (...versions) => versions.map((version) => `\t\t\t\tMARKETING_VERSION = ${version};\n`).join("");
// git diff -U0 の形。見出しの ---・+++ も - と + で始まる
const diff = (...lines) =>
  [
    "diff --git a/ios/NuTori.xcodeproj/project.pbxproj b/ios/NuTori.xcodeproj/project.pbxproj",
    "--- a/ios/NuTori.xcodeproj/project.pbxproj",
    "+++ b/ios/NuTori.xcodeproj/project.pbxproj",
    ...lines,
    "",
  ].join("\n");

describe("MARKETING_VERSION を読む", () => {
  describe("すべての構成で同じとき", () => {
    let input;
    before(() => {
      input = project("1.0.1", "1.0.1");
    });

    it("その値を返すこと", () => {
      assert.equal(readMarketingVersion(input), "1.0.1");
    });
  });

  describe("構成で食い違うとき", () => {
    let input;
    before(() => {
      input = project("1.0.1", "1.0");
    });

    it("止まること", () => {
      assert.throws(() => readMarketingVersion(input), ExpectedFailure);
    });
  });

  describe("無いとき", () => {
    let input;
    before(() => {
      input = "";
    });

    it("止まること", () => {
      assert.throws(() => readMarketingVersion(input), ExpectedFailure);
    });
  });

  describe("数の並びでないとき", () => {
    let input;
    before(() => {
      input = project("$(VERSION)");
    });

    it("止まること", () => {
      assert.throws(() => readMarketingVersion(input), ExpectedFailure);
    });
  });
});

describe("版の番号を比べる", () => {
  describe("桁の数字の数が違うとき", () => {
    let result;
    before(() => {
      result = compareVersions("1.10", "1.9");
    });

    it("数として比べること", () => {
      assert.equal(result, 1);
    });
  });

  describe("桁の数が違うとき", () => {
    let result;
    before(() => {
      result = compareVersions("1.0", "1.0.0");
    });

    it("欠けた桁を 0 とみなすこと", () => {
      assert.equal(result, 0);
    });
  });
});

describe("審査に通った版と比べる", () => {
  describe("通った版と同じ番号のとき", () => {
    let approved;
    let result;
    before(() => {
      approved = { versionString: "1.0", appStoreState: "READY_FOR_SALE" };
      result = findBlockingApprovedVersion("1.0", [approved]);
    });

    it("その通った版を返すこと", () => {
      assert.deepEqual(result, approved);
    });
  });

  describe("通った版より大きいとき", () => {
    let result;
    before(() => {
      result = findBlockingApprovedVersion("1.0.1", [{ versionString: "1.0", appStoreState: "READY_FOR_SALE" }]);
    });

    it("null を返すこと", () => {
      assert.equal(result, null);
    });
  });

  describe("同じ番号の版が審査に通る前のとき", () => {
    let result;
    before(() => {
      result = findBlockingApprovedVersion("1.1", [
        { versionString: "1.0", appStoreState: "READY_FOR_SALE" },
        { versionString: "1.1", appStoreState: "PREPARE_FOR_SUBMISSION" },
      ]);
    });

    it("null を返すこと", () => {
      assert.equal(result, null);
    });
  });

  describe("知らない状態の版のとき", () => {
    let unknown;
    let result;
    before(() => {
      unknown = { versionString: "1.1", appStoreState: "SOME_NEW_STATE" };
      result = findBlockingApprovedVersion("1.1", [unknown]);
    });

    it("通った版とみなすこと", () => {
      assert.deepEqual(result, unknown);
    });
  });

  describe("通った版が無いとき", () => {
    let result;
    before(() => {
      result = findBlockingApprovedVersion("1.0", []);
    });

    it("null を返すこと", () => {
      assert.equal(result, null);
    });
  });
});

describe("版の番号だけを変えた差分かを見る", () => {
  describe("MARKETING_VERSION の行だけを変えたとき", () => {
    let input;
    before(() => {
      input = diff(
        "@@ -375 +375 @@",
        "-\t\t\t\tMARKETING_VERSION = 1.2.1;",
        "+\t\t\t\tMARKETING_VERSION = 1.3.0;",
        "@@ -408 +408 @@",
        "-\t\t\t\tMARKETING_VERSION = 1.2.1;",
        "+\t\t\t\tMARKETING_VERSION = 1.3.0;",
      );
    });

    it("true を返すこと", () => {
      assert.equal(isMarketingVersionOnlyDiff(input), true);
    });
  });

  describe("ほかの行も変えたとき", () => {
    let input;
    before(() => {
      input = diff(
        "@@ -375 +375 @@",
        "-\t\t\t\tMARKETING_VERSION = 1.2.1;",
        "+\t\t\t\tMARKETING_VERSION = 1.3.0;",
        "@@ -533 +533 @@",
        "-\t\t\t\tversion = 3.98.2;",
        "+\t\t\t\tversion = 4.5.1;",
      );
    });

    it("false を返すこと", () => {
      assert.equal(isMarketingVersionOnlyDiff(input), false);
    });
  });

  describe("変えた行が無いとき", () => {
    let input;
    before(() => {
      input = "";
    });

    it("false を返すこと", () => {
      assert.equal(isMarketingVersionOnlyDiff(input), false);
    });
  });
});
