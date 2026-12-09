// scripts/app-store-connect-release の、今週出すかの判断と、版を整える書き込みの組み方と、送ってよい口の絞りを確かめる
"use strict";

const assert = require("node:assert/strict");
const { describe, it, before } = require("node:test");
const {
  isShippedFile,
  decideRelease,
  planReleaseSteps,
  assertReleaseWrite,
  nextPatchVersion,
  nextMinorVersion,
  parseWhatsNew,
  toSentKey,
} = require("./app-store-connect-release");
const { ExpectedFailure } = require("./expected-failure.js");

// 1.2.0 を出したあと、main が 1.3.0 に上がり、アプリを変えたビルド 190 が上がった週
const releasedVersion = { id: "v120", versionString: "1.2.0", state: "READY_FOR_DISTRIBUTION", createdDate: "2026-11-23T00:00:00Z" };
const facts = (overrides) => ({
  mainVersion: "1.3.0",
  versions: [releasedVersion],
  lastSubmitted: { ...releasedVersion, build: { id: "b176", number: "176", commit: "aaaa" } },
  candidate: { id: "b190", number: "190", commit: "cccc", newerAppCommit: null },
  appChanges: ["ios/NuTori/App/RootView.swift"],
  ...overrides,
});

// 版を整えるのに渡すもの
const input = {
  mainVersion: "1.3.0",
  build: { id: "b190", number: "190" },
  whatsNew: "直しました",
  whatsNewFile: "whats-new.txt",
  addForReview: true,
};

// 全部を整え終えた版と提出
const preparedVersion = (overrides) => ({
  id: "v130",
  versionString: "1.3.0",
  state: "PREPARE_FOR_SUBMISSION",
  releaseType: "AFTER_APPROVAL",
  build: { id: "b190", number: "190" },
  localization: { id: "l130", whatsNew: "直しました" },
  phasedRelease: { id: "p130" },
  ...overrides,
});
const preparedSubmission = { id: "s1", state: "READY_FOR_REVIEW", itemCount: 1, versionIds: ["v130"] };

const writesOf = (steps) => steps.filter((step) => step.kind === "send").map((step) => step.write);
const manualOf = (steps) => steps.filter((step) => step.kind === "manual").map((step) => step.manual);

describe("今週出すかを決める", () => {
  describe("審査の途中の版があるとき", () => {
    let result;
    before(() => {
      result = decideRelease(
        facts({ versions: [{ ...releasedVersion, id: "v130", versionString: "1.3.0", state: "WAITING_FOR_REVIEW" }, releasedVersion] }),
      );
    });

    it("in-review を返すこと", () => {
      assert.equal(result.name, "in-review");
    });
  });

  describe("Draft Submission に入れたまま、出していない版があるとき", () => {
    let result;
    before(() => {
      result = decideRelease(
        facts({ versions: [{ ...releasedVersion, id: "v130", versionString: "1.3.0", state: "READY_FOR_REVIEW" }, releasedVersion] }),
      );
    });

    it("in-review を返すこと", () => {
      assert.equal(result.name, "in-review");
    });
  });

  describe("知らない状態の版があるとき", () => {
    let result;
    before(() => {
      result = decideRelease(facts({ versions: [{ ...releasedVersion, id: "v130", state: "SOME_NEW_STATE" }, releasedVersion] }));
    });

    it("途中とみなして in-review を返すこと", () => {
      assert.equal(result.name, "in-review");
    });
  });

  describe("main の版が審査に出した版と同じとき", () => {
    let result;
    before(() => {
      result = decideRelease(facts({ mainVersion: "1.2.0" }));
    });

    it("version-not-bumped を返すこと", () => {
      assert.equal(result.name, "version-not-bumped");
    });
  });

  describe("main の版のビルドがまだ無いとき", () => {
    let result;
    before(() => {
      result = decideRelease(facts({ candidate: null, appChanges: null }));
    });

    it("no-build を返すこと", () => {
      assert.equal(result.name, "no-build");
    });
  });

  describe("ビルドより新しく、アプリのファイルを変えたコミットが main にあるとき", () => {
    let result;
    before(() => {
      result = decideRelease(facts({ candidate: { id: "b190", number: "190", commit: "cccc", newerAppCommit: "dddd" } }));
    });

    it("no-build を返すこと", () => {
      assert.equal(result.name, "no-build");
    });

    it("ビルドのコミットと新しいコミットの両方を理由に出すこと", () => {
      assert.match(result.reason, /cccc.*dddd/);
    });
  });

  describe("審査に出したビルドからアプリのファイルが変わっていないとき", () => {
    let result;
    before(() => {
      result = decideRelease(facts({ appChanges: [] }));
    });

    it("no-changes を返すこと", () => {
      assert.equal(result.name, "no-changes");
    });
  });

  describe("アプリを変えた新しいビルドがあるとき", () => {
    let result;
    before(() => {
      result = decideRelease(facts({}));
    });

    it("prepare を返すこと", () => {
      assert.equal(result.name, "prepare");
    });
  });

  describe("却下された版があり、アプリを変えた新しいビルドがあるとき", () => {
    let result;
    before(() => {
      const rejected = { id: "v130", versionString: "1.3.0", state: "REJECTED", createdDate: "2026-12-01T00:00:00Z" };
      result = decideRelease(
        facts({
          mainVersion: "1.4.0",
          versions: [rejected, releasedVersion],
          lastSubmitted: { ...rejected, build: { id: "b190", number: "190", commit: "cccc" } },
          candidate: { id: "b195", number: "195", commit: "eeee", newerAppCommit: null },
        }),
      );
    });

    it("prepare を返すこと", () => {
      assert.equal(result.name, "prepare");
    });
  });
});

describe("版を整える書き込みを組む", () => {
  describe("Draft Submission に入れないとき", () => {
    let steps;
    before(() => {
      const version = preparedVersion({ state: "PREPARE_FOR_SUBMISSION" });
      steps = planReleaseSteps({ version, submission: null }, { ...input, addForReview: false }, new Set());
    });

    it("提出を作らず、何も送らないこと", () => {
      assert.deepEqual(writesOf(steps), []);
    });
  });

  describe("releaseType が承認後の公開でないとき", () => {
    let steps;
    before(() => {
      const version = preparedVersion({ releaseType: "MANUAL" });
      steps = planReleaseSteps({ version, submission: preparedSubmission }, input, new Set());
    });

    it("releaseType の手順で、承認されたら公開する形にすることを送ること", () => {
      const send = steps.find((step) => step.kind === "send");
      assert.equal(send.key, "releaseType");
      assert.deepEqual(send.write.body.data.attributes, { releaseType: "AFTER_APPROVAL" });
    });
  });

  describe("編集できる版が無いとき", () => {
    let steps;
    before(() => {
      steps = planReleaseSteps({ version: null, submission: null }, input, new Set());
    });

    it("main の版の番号で、承認されたら公開する版を作ることだけを送ること", () => {
      assert.deepEqual(writesOf(steps), [
        {
          method: "POST",
          path: "/v1/appStoreVersions",
          body: {
            data: {
              type: "appStoreVersions",
              attributes: { platform: "IOS", versionString: "1.3.0", releaseType: "AFTER_APPROVAL" },
              relationships: { app: { data: { type: "apps", id: "6816842705" } } },
            },
          },
        },
      ]);
    });
  });

  describe("編集できる版の番号が main と違うとき", () => {
    let steps;
    before(() => {
      const version = preparedVersion({ versionString: "1.2.1", state: "REJECTED", build: { id: "b180", number: "180" } });
      steps = planReleaseSteps({ version, submission: preparedSubmission }, input, new Set());
    });

    it("版の番号を書き換えることだけを送ること", () => {
      assert.deepEqual(writesOf(steps), [
        {
          method: "PATCH",
          path: "/v1/appStoreVersions/v130",
          body: { data: { type: "appStoreVersions", id: "v130", attributes: { versionString: "1.3.0" } } },
        },
      ]);
    });
  });

  describe("ビルドと新機能の文が違い、提出が無いとき", () => {
    let steps;
    before(() => {
      const version = preparedVersion({ build: { id: "b180", number: "180" }, localization: { id: "l130", whatsNew: null } });
      steps = planReleaseSteps({ version, submission: null }, input, new Set());
    });

    it("ビルドを付けることと新機能の文を書くことを送ること", () => {
      assert.deepEqual(
        writesOf(steps).map(({ method, path }) => `${method} ${path}`),
        ["PATCH /v1/appStoreVersions/v130/relationships/build", "PATCH /v1/appStoreVersionLocalizations/l130"],
      );
    });

    it("提出を作るのは、ビルドと新機能の文が済むまで待つこと", () => {
      assert.equal(steps.find((step) => step.key === "review").kind, "waiting");
    });
  });

  describe("全部が整っているとき", () => {
    let steps;
    before(() => {
      steps = planReleaseSteps({ version: preparedVersion(), submission: preparedSubmission }, input, new Set());
    });

    it("何も送らないこと", () => {
      assert.deepEqual(writesOf(steps), []);
    });

    it("手でやることが無いこと", () => {
      assert.deepEqual(manualOf(steps), []);
    });
  });

  describe("ビルドを付けることが 403 で断られたとき", () => {
    let steps;
    before(() => {
      const version = preparedVersion({ build: null, localization: { id: "l130", whatsNew: null } });
      steps = planReleaseSteps({ version, submission: null }, input, new Set(["build"]));
    });

    it("ビルドに頼らない新機能の文は送ること", () => {
      assert.deepEqual(
        writesOf(steps).map(({ method, path }) => `${method} ${path}`),
        ["PATCH /v1/appStoreVersionLocalizations/l130"],
      );
    });

    it("ビルドを選ぶことと、審査に入れることを手でやることに出すこと", () => {
      assert.deepEqual(manualOf(steps), [
        "版のページの「Build」の欄で build 190 を選ぶ",
        "版のページの「Add for Review」で、版を Draft Submission に入れる",
      ]);
    });
  });

  describe("版を作ることが 403 で断られたとき", () => {
    let steps;
    before(() => {
      steps = planReleaseSteps({ version: null, submission: null }, input, new Set(["version"]));
    });

    it("何も送らないこと", () => {
      assert.deepEqual(writesOf(steps), []);
    });

    it("全部の手順を手でやることに出すこと", () => {
      assert.equal(manualOf(steps).length, 6);
    });
  });
});

describe("送ってよい口", () => {
  describe("版にビルドを付ける PATCH のとき", () => {
    let write;
    before(() => {
      write = { method: "PATCH", path: "/v1/appStoreVersions/abc-123/relationships/build" };
    });

    it("通すこと", () => {
      assert.doesNotThrow(() => assertReleaseWrite(write));
    });
  });

  describe("提出に版を入れる POST のとき", () => {
    let write;
    before(() => {
      write = { method: "POST", path: "/v1/reviewSubmissionItems" };
    });

    it("通すこと", () => {
      assert.doesNotThrow(() => assertReleaseWrite(write));
    });
  });

  describe("提出を審査に出す PATCH のとき", () => {
    let write;
    before(() => {
      write = { method: "PATCH", path: "/v1/reviewSubmissions/abc-123" };
    });

    it("断ること", () => {
      assert.throws(() => assertReleaseWrite(write), ExpectedFailure);
    });
  });

  describe("通す口にクエリを付けたとき", () => {
    let write;
    before(() => {
      write = { method: "POST", path: "/v1/reviewSubmissions?filter[app]=6816842705" };
    });

    it("断ること", () => {
      assert.throws(() => assertReleaseWrite(write), ExpectedFailure);
    });
  });
});

describe("次の版の番号を決める", () => {
  describe("直しだけのとき", () => {
    describe("3つ目の桁があるとき", () => {
      let result;
      before(() => {
        result = nextPatchVersion("1.2.1");
      });

      it("3つ目を上げること", () => {
        assert.equal(result, "1.2.2");
      });
    });

    describe("桁が2つのとき", () => {
      let result;
      before(() => {
        result = nextPatchVersion("1.0");
      });

      it("3つ目を足して上げること", () => {
        assert.equal(result, "1.0.1");
      });
    });
  });

  describe("機能を足したとき", () => {
    describe("3つ目の桁があるとき", () => {
      let result;
      before(() => {
        result = nextMinorVersion("1.2.1");
      });

      it("2つ目を上げ、3つ目を 0 にすること", () => {
        assert.equal(result, "1.3.0");
      });
    });

    describe("2つ目の桁が 9 のとき", () => {
      let result;
      before(() => {
        result = nextMinorVersion("1.9.3");
      });

      it("数として上げること", () => {
        assert.equal(result, "1.10.0");
      });
    });

    describe("桁が2つのとき", () => {
      let result;
      before(() => {
        result = nextMinorVersion("1.0");
      });

      it("3つ目を足すこと", () => {
        assert.equal(result, "1.1.0");
      });
    });
  });
});

describe("新機能の文を読む", () => {
  describe("前後に空白があるとき", () => {
    let result;
    before(() => {
      result = parseWhatsNew("\n- 直しました\n\n");
    });

    it("前後の空白を除くこと", () => {
      assert.equal(result, "- 直しました");
    });
  });

  describe("空白だけのとき", () => {
    let text;
    before(() => {
      text = " \n ";
    });

    it("止まること", () => {
      assert.throws(() => parseWhatsNew(text), ExpectedFailure);
    });
  });

  describe("4000 文字を超えるとき", () => {
    let text;
    before(() => {
      text = "あ".repeat(4001);
    });

    it("止まること", () => {
      assert.throws(() => parseWhatsNew(text), ExpectedFailure);
    });
  });
});

describe("アプリに入るファイルかを決める", () => {
  describe("アプリの Swift のとき", () => {
    let path;
    before(() => {
      path = "ios/NuTori/Timeline/TimelineScreen.swift";
    });

    it("入ること", () => {
      assert.equal(isShippedFile(path), true);
    });
  });

  describe("アプリのテストのとき", () => {
    let path;
    before(() => {
      path = "ios/NuToriTests/Sync/RecordSyncBackgroundRefreshTests.swift";
    });

    it("入らないこと", () => {
      assert.equal(isShippedFile(path), false);
    });
  });

  describe("UI テストのとき", () => {
    let path;
    before(() => {
      path = "ios/NuToriUITests/ListingScreenshots.swift";
    });

    it("入らないこと", () => {
      assert.equal(isShippedFile(path), false);
    });
  });

  describe("NuToriCore のテストのとき", () => {
    let path;
    before(() => {
      path = "ios/NuToriCore/Tests/NuToriCoreTests/TimelineViewportTests+PastBugs.swift";
    });

    it("入らないこと", () => {
      assert.equal(isShippedFile(path), false);
    });
  });

  describe("文書のとき", () => {
    let path;
    before(() => {
      path = "ios/AGENTS.md";
    });

    it("入らないこと", () => {
      assert.equal(isShippedFile(path), false);
    });
  });
});

describe("同じ書き込みの2回目を見分ける目印を作る", () => {
  describe("同じ手順で口が違うとき", () => {
    let keys;
    before(() => {
      keys = [
        { key: "review", write: { method: "POST", path: "/v1/reviewSubmissions" } },
        { key: "review", write: { method: "POST", path: "/v1/reviewSubmissionItems" } },
      ].map(toSentKey);
    });

    it("違う目印になること", () => {
      assert.notEqual(keys[0], keys[1]);
    });
  });

  describe("同じ口で手順が違うとき", () => {
    let keys;
    before(() => {
      keys = [
        { key: "version", write: { method: "PATCH", path: "/v1/appStoreVersions/v130" } },
        { key: "releaseType", write: { method: "PATCH", path: "/v1/appStoreVersions/v130" } },
      ].map(toSentKey);
    });

    it("違う目印になること", () => {
      assert.notEqual(keys[0], keys[1]);
    });
  });

  describe("同じ手順で同じ口のとき", () => {
    let keys;
    before(() => {
      const step = { key: "build", write: { method: "PATCH", path: "/v1/appStoreVersions/v130/relationships/build" } };
      keys = [step, step].map(toSentKey);
    });

    it("同じ目印になること", () => {
      assert.equal(keys[0], keys[1]);
    });
  });
});
