// scripts/app-store-connect-listing の、送ってよい口の絞りと、正本と違うものだけを送る組み方を確かめる
"use strict";

const assert = require("node:assert/strict");
const { describe, it, before } = require("node:test");
const {
  assertListingWrite,
  assertUploadUrl,
  selectTargets,
  diffListing,
  planPromotionalTextWrites,
  planTextWrites,
  planScreenshotChanges,
  assertScreenshotsEditable,
} = require("./app-store-connect-listing");
const { ExpectedFailure } = require("./expected-failure.js");

const listing = {
  name: "name",
  subtitle: { status: "final", text: "subtitle" },
  promotionalText: { status: "final", text: "promotional" },
  description: { status: "final", text: "description" },
  keywords: "a,b",
  reviewNotes: "notes",
  urls: {
    support: "https://nu-tori.app/support",
    marketing: "https://nu-tori.app",
    privacyPolicy: "https://nu-tori.app/privacy",
    terms: "https://nu-tori.app/terms",
  },
};

// 正本と同じ値を持つ行
const sameVersionAttributes = () => ({
  promotionalText: "promotional",
  description: "description",
  keywords: "a,b",
  supportUrl: "https://nu-tori.app/support",
  marketingUrl: "https://nu-tori.app",
  whatsNew: null,
});
const sameAppInfoAttributes = () => ({
  name: "name",
  subtitle: "subtitle",
  privacyPolicyUrl: "https://nu-tori.app/privacy",
});
const sameReviewDetailAttributes = () => ({ notes: "notes", demoAccountRequired: false });

// 版の相手。言語の行と審査の詳細の行の属性を渡す（null なら行が無い）
const versionTarget = (id, state, { localization, reviewDetail }) => ({
  id,
  state,
  rows: {
    appStoreVersionLocalizations: localization === null ? null : { id: `${id}-l`, attributes: localization },
    appStoreReviewDetails: reviewDetail === null ? null : { id: `${id}-r`, attributes: reviewDetail },
  },
  screenshots: [],
});
const appInfoTarget = (id, state, attributes) => ({
  id,
  state,
  rows: { appInfoLocalizations: attributes === null ? null : { id: `${id}-l`, attributes } },
});
const sameVersion = (id, state) =>
  versionTarget(id, state, { localization: sameVersionAttributes(), reviewDetail: sameReviewDetailAttributes() });

const screenshot = (name) => ({ name, referenceName: `nu-tori-${name}-hash` });
const placement = (id, name) => ({ id, referenceName: `nu-tori-${name}-hash` });

describe("送ってよい口", () => {
  describe("通す口", () => {
    describe("版の言語の行の PATCH のとき", () => {
      let write;
      before(() => {
        write = { method: "PATCH", path: "/v1/appStoreVersionLocalizations/abc-123" };
      });

      it("通すこと", () => {
        assert.doesNotThrow(() => assertListingWrite(write));
      });
    });

    describe("App 情報の言語の行の PATCH のとき", () => {
      let write;
      before(() => {
        write = { method: "PATCH", path: "/v1/appInfoLocalizations/abc-123" };
      });

      it("通すこと", () => {
        assert.doesNotThrow(() => assertListingWrite(write));
      });
    });

    describe("審査の詳細の PATCH のとき", () => {
      let write;
      before(() => {
        write = { method: "PATCH", path: "/v1/appStoreReviewDetails/abc-123" };
      });

      it("通すこと", () => {
        assert.doesNotThrow(() => assertListingWrite(write));
      });
    });

    describe("画像の予約のとき", () => {
      let write;
      before(() => {
        write = { method: "POST", path: "/v1/appAssetLibraryImages" };
      });

      it("通すこと", () => {
        assert.doesNotThrow(() => assertListingWrite(write));
      });
    });

    describe("置き場を外すとき", () => {
      let write;
      before(() => {
        write = { method: "DELETE", path: "/v1/appAssetLibraryPlacements/abc-123" };
      });

      it("通すこと", () => {
        assert.doesNotThrow(() => assertListingWrite(write));
      });
    });

    describe("置き場を並べるとき", () => {
      let write;
      before(() => {
        write = { method: "POST", path: "/v1/appAssetLibraryPlacementOrderingRequests" };
      });

      it("通すこと", () => {
        assert.doesNotThrow(() => assertListingWrite(write));
      });
    });
  });

  describe("断る口", () => {
    describe("審査に出す提出を作るとき", () => {
      let write;
      before(() => {
        write = { method: "POST", path: "/v1/reviewSubmissions" };
      });

      it("断ること", () => {
        assert.throws(() => assertListingWrite(write), ExpectedFailure);
      });
    });

    describe("審査に出す提出を送るとき", () => {
      let write;
      before(() => {
        write = { method: "PATCH", path: "/v1/reviewSubmissions/abc-123" };
      });

      it("断ること", () => {
        assert.throws(() => assertListingWrite(write), ExpectedFailure);
      });
    });

    describe("公開を頼むとき", () => {
      let write;
      before(() => {
        write = { method: "POST", path: "/v1/appStoreVersionReleaseRequests" };
      });

      it("断ること", () => {
        assert.throws(() => assertListingWrite(write), ExpectedFailure);
      });
    });

    describe("版を作るとき", () => {
      let write;
      before(() => {
        write = { method: "POST", path: "/v1/appStoreVersions" };
      });

      it("断ること", () => {
        assert.throws(() => assertListingWrite(write), ExpectedFailure);
      });
    });

    describe("言語の行を消すとき", () => {
      let write;
      before(() => {
        write = { method: "DELETE", path: "/v1/appStoreVersionLocalizations/abc-123" };
      });

      it("断ること", () => {
        assert.throws(() => assertListingWrite(write), ExpectedFailure);
      });
    });

    describe("ライブラリの画像を消すとき", () => {
      let write;
      before(() => {
        write = { method: "DELETE", path: "/v1/appAssetLibraryImages/abc-123" };
      });

      it("断ること", () => {
        assert.throws(() => assertListingWrite(write), ExpectedFailure);
      });
    });

    describe("言語の行の ID のあとにパスが続くとき", () => {
      let write;
      before(() => {
        write = { method: "PATCH", path: "/v1/appStoreVersionLocalizations/abc-123/appScreenshotSets" };
      });

      it("断ること", () => {
        assert.throws(() => assertListingWrite(write), ExpectedFailure);
      });
    });

    describe("クエリが付いているとき", () => {
      let write;
      before(() => {
        write = { method: "PATCH", path: "/v1/appInfoLocalizations/abc-123?include=appInfo" };
      });

      it("断ること", () => {
        assert.throws(() => assertListingWrite(write), ExpectedFailure);
      });
    });

    describe("API のほかのホストのとき", () => {
      let write;
      before(() => {
        write = { method: "PATCH", path: "https://example.com/v1/appInfoLocalizations/abc-123" };
      });

      it("断ること", () => {
        assert.throws(() => assertListingWrite(write), ExpectedFailure);
      });
    });
  });
});

describe("画像の上げ先", () => {
  describe("Apple の上げ先のとき", () => {
    let url;
    before(() => {
      url = "https://store-030.blobstore.apple.com/upload/abc?Expires=1";
    });

    it("通すこと", () => {
      assert.doesNotThrow(() => assertUploadUrl(url));
    });
  });

  describe("Apple の外のホストのとき", () => {
    let url;
    before(() => {
      url = "https://apple.com.example.com/upload";
    });

    it("断ること", () => {
      assert.throws(() => assertUploadUrl(url), ExpectedFailure);
    });
  });

  describe("https でないとき", () => {
    let url;
    before(() => {
      url = "http://store-030.blobstore.apple.com/upload";
    });

    it("断ること", () => {
      assert.throws(() => assertUploadUrl(url), ExpectedFailure);
    });
  });
});

describe("写す相手を選ぶ", () => {
  describe("公開中の版と、次の版があるとき", () => {
    let targets;
    before(() => {
      targets = selectTargets({
        versions: [
          { id: "v2", state: "PREPARE_FOR_SUBMISSION", createdDate: "2026-11-23T13:10:45-08:00" },
          { id: "v1", state: "READY_FOR_DISTRIBUTION", createdDate: "2026-11-20T20:32:36-08:00" },
        ],
        appInfos: [
          { id: "i1", state: "READY_FOR_DISTRIBUTION" },
          { id: "i2", state: "PREPARE_FOR_SUBMISSION" },
        ],
      });
    });

    it("公開中のものと編集できるものを分けて選ぶこと", () => {
      assert.deepEqual(targets, {
        appStoreVersions: {
          live: { id: "v1", state: "READY_FOR_DISTRIBUTION" },
          editable: { id: "v2", state: "PREPARE_FOR_SUBMISSION" },
        },
        appInfos: {
          live: { id: "i1", state: "READY_FOR_DISTRIBUTION" },
          editable: { id: "i2", state: "PREPARE_FOR_SUBMISSION" },
        },
      });
    });
  });

  describe("次の版が Draft Submission に入っているとき", () => {
    let targets;
    before(() => {
      targets = selectTargets({
        versions: [
          { id: "v2", state: "READY_FOR_REVIEW", createdDate: "2026-12-09T11:49:20-08:00" },
          { id: "v1", state: "READY_FOR_DISTRIBUTION", createdDate: "2026-11-23T13:10:45-08:00" },
        ],
        appInfos: [
          { id: "i1", state: "READY_FOR_DISTRIBUTION" },
          { id: "i2", state: "READY_FOR_REVIEW" },
        ],
      });
    });

    it("文言を写す相手に選ぶこと", () => {
      assert.deepEqual(
        [targets.appStoreVersions.editable, targets.appInfos.editable],
        [
          { id: "v2", state: "READY_FOR_REVIEW" },
          { id: "i2", state: "READY_FOR_REVIEW" },
        ],
      );
    });
  });

  describe("公開を終えた古い版が先に並ぶとき", () => {
    let targets;
    before(() => {
      targets = selectTargets({
        versions: [
          { id: "v1", state: "READY_FOR_DISTRIBUTION", createdDate: "2026-09-27T23:17:02-07:00" },
          { id: "v2", state: "READY_FOR_DISTRIBUTION", createdDate: "2026-11-23T13:10:45-08:00" },
        ],
        appInfos: [{ id: "i1", state: "READY_FOR_DISTRIBUTION" }],
      });
    });

    it("作った日の新しい版を公開中の版に選ぶこと", () => {
      assert.equal(targets.appStoreVersions.live.id, "v2");
    });
  });

  describe("次の版が審査を待っているとき", () => {
    let targets;
    before(() => {
      targets = selectTargets({
        versions: [{ id: "v2", state: "WAITING_FOR_REVIEW", createdDate: "2026-11-23T13:10:45-08:00" }],
        appInfos: [{ id: "i2", state: "WAITING_FOR_REVIEW" }],
      });
    });

    it("編集できる版を選ばないこと", () => {
      assert.equal(targets.appStoreVersions.editable, null);
    });

    it("編集できる App 情報を選ばないこと", () => {
      assert.equal(targets.appInfos.editable, null);
    });
  });
});

describe("正本と違う欄を挙げる", () => {
  describe("公開中の版に日本語の行と審査の詳細が無いとき", () => {
    let rows;
    before(() => {
      rows = diffListing(listing, {
        appStoreVersions: {
          live: versionTarget("v1", "READY_FOR_DISTRIBUTION", { localization: null, reviewDetail: null }),
          editable: null,
        },
        appInfos: { live: null, editable: null },
      });
    });

    it("版の欄を全部、今の値を null として挙げること", () => {
      assert.deepEqual(
        rows.map(({ field, where, current }) => ({ field, where, current })),
        ["promotionalText", "description", "keywords", "supportUrl", "marketingUrl", "notes"].map((field) => ({
          field,
          where: "live",
          current: null,
        })),
      );
    });
  });

  describe("編集できる版のキーワードだけが違うとき", () => {
    let rows;
    before(() => {
      rows = diffListing(listing, {
        appStoreVersions: {
          live: null,
          editable: versionTarget("v2", "PREPARE_FOR_SUBMISSION", {
            localization: { ...sameVersionAttributes(), keywords: "a" },
            reviewDetail: sameReviewDetailAttributes(),
          }),
        },
        appInfos: { live: null, editable: null },
      });
    });

    it("その欄だけを、相手の状態と今の値と正本の値とともに挙げること", () => {
      assert.deepEqual(rows, [
        {
          field: "keywords",
          where: "editable",
          state: "PREPARE_FOR_SUBMISSION",
          resource: "appStoreVersionLocalizations",
          owner: "appStoreVersions",
          current: "a",
          desired: "a,b",
        },
      ]);
    });
  });
});

describe("送る PATCH を組む", () => {
  describe("文言を写すとき", () => {
    describe("編集できる版の説明文と審査へのメモ、App 情報のサブタイトルが違うとき", () => {
      let writes;
      before(() => {
        writes = planTextWrites(listing, {
          appStoreVersions: {
            live: null,
            editable: versionTarget("v2", "PREPARE_FOR_SUBMISSION", {
              localization: { ...sameVersionAttributes(), description: "old" },
              reviewDetail: { ...sameReviewDetailAttributes(), notes: "old" },
            }),
          },
          appInfos: {
            live: null,
            editable: appInfoTarget("i2", "PREPARE_FOR_SUBMISSION", { ...sameAppInfoAttributes(), subtitle: "old" }),
          },
        });
      });

      it("違う欄だけを、書く行ごとに1つの PATCH にすること", () => {
        assert.deepEqual(writes, [
          {
            method: "PATCH",
            path: "/v1/appInfoLocalizations/i2-l",
            body: { data: { type: "appInfoLocalizations", id: "i2-l", attributes: { subtitle: "subtitle" } } },
          },
          {
            method: "PATCH",
            path: "/v1/appStoreVersionLocalizations/v2-l",
            body: {
              data: { type: "appStoreVersionLocalizations", id: "v2-l", attributes: { description: "description" } },
            },
          },
          {
            method: "PATCH",
            path: "/v1/appStoreReviewDetails/v2-r",
            body: { data: { type: "appStoreReviewDetails", id: "v2-r", attributes: { notes: "notes" } } },
          },
        ]);
      });
    });

    describe("公開中の版だけが正本と違うとき", () => {
      let writes;
      before(() => {
        writes = planTextWrites(listing, {
          appStoreVersions: {
            live: versionTarget("v1", "READY_FOR_DISTRIBUTION", {
              localization: { ...sameVersionAttributes(), description: "old" },
              reviewDetail: { ...sameReviewDetailAttributes(), notes: "old" },
            }),
            editable: sameVersion("v2", "PREPARE_FOR_SUBMISSION"),
          },
          appInfos: {
            live: null,
            editable: appInfoTarget("i2", "PREPARE_FOR_SUBMISSION", sameAppInfoAttributes()),
          },
        });
      });

      it("何も送らないこと", () => {
        assert.deepEqual(writes, []);
      });
    });

    describe("編集できる版が無いとき", () => {
      let targets;
      before(() => {
        targets = {
          appStoreVersions: { live: sameVersion("v1", "READY_FOR_DISTRIBUTION"), editable: null },
          appInfos: {
            live: null,
            editable: appInfoTarget("i2", "PREPARE_FOR_SUBMISSION", sameAppInfoAttributes()),
          },
        };
      });

      it("止まること", () => {
        assert.throws(() => planTextWrites(listing, targets), ExpectedFailure);
      });
    });

    describe("編集できる版に日本語の行が無いとき", () => {
      let targets;
      before(() => {
        targets = {
          appStoreVersions: {
            live: null,
            editable: versionTarget("v2", "PREPARE_FOR_SUBMISSION", {
              localization: null,
              reviewDetail: sameReviewDetailAttributes(),
            }),
          },
          appInfos: {
            live: null,
            editable: appInfoTarget("i2", "PREPARE_FOR_SUBMISSION", sameAppInfoAttributes()),
          },
        };
      });

      it("止まること", () => {
        assert.throws(() => planTextWrites(listing, targets), ExpectedFailure);
      });
    });
  });

  describe("プロモーション用テキストだけを写すとき", () => {
    describe("公開中の版のプロモーション用テキストと説明文が違うとき", () => {
      let writes;
      before(() => {
        writes = planPromotionalTextWrites(listing, {
          appStoreVersions: {
            live: versionTarget("v1", "READY_FOR_DISTRIBUTION", {
              localization: { ...sameVersionAttributes(), promotionalText: "old", description: "old" },
              reviewDetail: { ...sameReviewDetailAttributes(), notes: "old" },
            }),
            editable: null,
          },
          appInfos: { live: null, editable: null },
        });
      });

      it("公開中の版に、プロモーション用テキストだけを送ること", () => {
        assert.deepEqual(writes, [
          {
            method: "PATCH",
            path: "/v1/appStoreVersionLocalizations/v1-l",
            body: {
              data: {
                type: "appStoreVersionLocalizations",
                id: "v1-l",
                attributes: { promotionalText: "promotional" },
              },
            },
          },
        ]);
      });
    });

    describe("公開中の版が無いとき", () => {
      let targets;
      before(() => {
        targets = {
          appStoreVersions: { live: null, editable: sameVersion("v2", "PREPARE_FOR_SUBMISSION") },
          appInfos: { live: null, editable: null },
        };
      });

      it("止まること", () => {
        assert.throws(() => planPromotionalTextWrites(listing, targets), ExpectedFailure);
      });
    });
  });
});

describe("スクリーンショットの足し外しを決める", () => {
  describe("正本と同じ画像が同じ順に置いてあるとき", () => {
    let changes;
    before(() => {
      changes = planScreenshotChanges(
        [screenshot("01"), screenshot("02")],
        [placement("p1", "01"), placement("p2", "02")],
      );
    });

    it("何もしないこと", () => {
      assert.equal(changes, null);
    });
  });

  describe("同じ画像が違う順に置いてあるとき", () => {
    let changes;
    before(() => {
      changes = planScreenshotChanges(
        [screenshot("01"), screenshot("02")],
        [placement("p2", "02"), placement("p1", "01")],
      );
    });

    it("足し外しをせず、並べ直すだけにすること", () => {
      assert.deepEqual(changes, {
        create: [],
        remove: [],
        orderedReferenceNames: ["nu-tori-01-hash", "nu-tori-02-hash"],
      });
    });
  });

  describe("1枚の中身が変わり、正本に無い画像が置いてあるとき", () => {
    let changes;
    before(() => {
      changes = planScreenshotChanges(
        [screenshot("01"), { name: "02", referenceName: "nu-tori-02-new" }],
        [placement("p1", "01"), placement("p2", "02"), { id: "p9", referenceName: "05.png (13)" }],
      );
    });

    it("変わった画像を足し、正本に無いものを外すこと", () => {
      assert.deepEqual(changes, {
        create: [{ name: "02", referenceName: "nu-tori-02-new" }],
        remove: ["p2", "p9"],
        orderedReferenceNames: ["nu-tori-01-hash", "nu-tori-02-new"],
      });
    });
  });

  describe("同じ画像が2回置いてあるとき", () => {
    let changes;
    before(() => {
      changes = planScreenshotChanges([screenshot("01")], [placement("p1", "01"), placement("p2", "01")]);
    });

    it("後ろのほうを外すこと", () => {
      assert.deepEqual(changes.remove, ["p2"]);
    });
  });
});

describe("スクリーンショットを写す門", () => {
  describe("次の版が Draft Submission に入っているとき", () => {
    let targets;
    before(() => {
      targets = selectTargets({
        versions: [{ id: "v2", state: "READY_FOR_REVIEW", createdDate: "2026-12-09T11:49:20-08:00" }],
        appInfos: [{ id: "i2", state: "READY_FOR_REVIEW" }],
      });
    });

    it("写さずに止まること", () => {
      assert.throws(() => assertScreenshotsEditable(targets), ExpectedFailure);
    });
  });

  describe("次の版が提出の準備中のとき", () => {
    let targets;
    before(() => {
      targets = selectTargets({
        versions: [{ id: "v2", state: "PREPARE_FOR_SUBMISSION", createdDate: "2026-12-09T11:49:20-08:00" }],
        appInfos: [{ id: "i2", state: "PREPARE_FOR_SUBMISSION" }],
      });
    });

    it("止まらないこと", () => {
      assert.doesNotThrow(() => assertScreenshotsEditable(targets));
    });
  });
});
