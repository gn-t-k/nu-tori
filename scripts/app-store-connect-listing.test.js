// scripts/app-store-connect-listing の、送ってよい口の絞りと、正本と違う欄だけを送る組み方を確かめる
"use strict";

const assert = require("node:assert/strict");
const { describe, it, before } = require("node:test");
const {
  assertListingWrite,
  selectTargets,
  diffListing,
  planPromotionalTextWrites,
  planTextWrites,
} = require("./app-store-connect-listing");
const { ExpectedFailure } = require("./expected-failure.js");

const listing = {
  name: "name",
  subtitle: { status: "final", text: "subtitle" },
  promotionalText: { status: "final", text: "promotional" },
  description: { status: "final", text: "description" },
  keywords: "a,b",
  urls: {
    support: "https://nu-tori.app/support",
    marketing: "https://nu-tori.app",
    privacyPolicy: "https://nu-tori.app/privacy",
    terms: "https://nu-tori.app/terms",
  },
};

// 正本と同じ値を持つ日本語の行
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

const target = (id, state, localization) => ({ id, state, localization });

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
        appStoreVersionLocalizations: {
          live: { id: "v1", state: "READY_FOR_DISTRIBUTION" },
          editable: { id: "v2", state: "PREPARE_FOR_SUBMISSION" },
        },
        appInfoLocalizations: {
          live: { id: "i1", state: "READY_FOR_DISTRIBUTION" },
          editable: { id: "i2", state: "PREPARE_FOR_SUBMISSION" },
        },
      });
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
      assert.equal(targets.appStoreVersionLocalizations.live.id, "v2");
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
      assert.equal(targets.appStoreVersionLocalizations.editable, null);
    });

    it("編集できる App 情報を選ばないこと", () => {
      assert.equal(targets.appInfoLocalizations.editable, null);
    });
  });
});

describe("正本と違う欄を挙げる", () => {
  describe("公開中の版に日本語の行が無いとき", () => {
    let rows;
    before(() => {
      rows = diffListing(listing, {
        appStoreVersionLocalizations: { live: target("v1", "READY_FOR_DISTRIBUTION", null), editable: null },
        appInfoLocalizations: { live: null, editable: null },
      });
    });

    it("版の欄を全部、今の値を null として挙げること", () => {
      assert.deepEqual(
        rows.map(({ field, where, current }) => ({ field, where, current })),
        ["promotionalText", "description", "keywords", "supportUrl", "marketingUrl"].map((field) => ({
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
        appStoreVersionLocalizations: {
          live: null,
          editable: target("v2", "PREPARE_FOR_SUBMISSION", {
            id: "vl2",
            attributes: { ...sameVersionAttributes(), keywords: "a" },
          }),
        },
        appInfoLocalizations: { live: null, editable: null },
      });
    });

    it("その欄だけを、相手の状態と今の値と正本の値とともに挙げること", () => {
      assert.deepEqual(rows, [
        {
          field: "keywords",
          where: "editable",
          state: "PREPARE_FOR_SUBMISSION",
          resource: "appStoreVersionLocalizations",
          current: "a",
          desired: "a,b",
        },
      ]);
    });
  });
});

describe("送る PATCH を組む", () => {
  describe("文言を写すとき", () => {
    describe("編集できる版の説明文と、App 情報のサブタイトルが違うとき", () => {
      let writes;
      before(() => {
        writes = planTextWrites(
          listing,
          {
            appStoreVersionLocalizations: {
              live: null,
              editable: target("v2", "PREPARE_FOR_SUBMISSION", {
                id: "vl2",
                attributes: { ...sameVersionAttributes(), description: "old" },
              }),
            },
            appInfoLocalizations: {
              live: null,
              editable: target("i2", "PREPARE_FOR_SUBMISSION", {
                id: "il2",
                attributes: { ...sameAppInfoAttributes(), subtitle: "old" },
              }),
            },
          },
        );
      });

      it("違う欄だけを、言語の行ごとに1つの PATCH にすること", () => {
        assert.deepEqual(writes, [
          {
            method: "PATCH",
            path: "/v1/appInfoLocalizations/il2",
            body: { data: { type: "appInfoLocalizations", id: "il2", attributes: { subtitle: "subtitle" } } },
          },
          {
            method: "PATCH",
            path: "/v1/appStoreVersionLocalizations/vl2",
            body: {
              data: { type: "appStoreVersionLocalizations", id: "vl2", attributes: { description: "description" } },
            },
          },
        ]);
      });
    });

    describe("公開中の版だけが正本と違うとき", () => {
      let writes;
      before(() => {
        writes = planTextWrites(
          listing,
          {
            appStoreVersionLocalizations: {
              live: target("v1", "READY_FOR_DISTRIBUTION", {
                id: "vl1",
                attributes: { ...sameVersionAttributes(), description: "old" },
              }),
              editable: target("v2", "PREPARE_FOR_SUBMISSION", { id: "vl2", attributes: sameVersionAttributes() }),
            },
            appInfoLocalizations: {
              live: null,
              editable: target("i2", "PREPARE_FOR_SUBMISSION", { id: "il2", attributes: sameAppInfoAttributes() }),
            },
          },
        );
      });

      it("何も送らないこと", () => {
        assert.deepEqual(writes, []);
      });
    });

    describe("編集できる版が無いとき", () => {
      let targets;
      before(() => {
        targets = {
          appStoreVersionLocalizations: {
            live: target("v1", "READY_FOR_DISTRIBUTION", { id: "vl1", attributes: sameVersionAttributes() }),
            editable: null,
          },
          appInfoLocalizations: {
            live: null,
            editable: target("i2", "PREPARE_FOR_SUBMISSION", { id: "il2", attributes: sameAppInfoAttributes() }),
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
          appStoreVersionLocalizations: {
            live: null,
            editable: target("v2", "PREPARE_FOR_SUBMISSION", null),
          },
          appInfoLocalizations: {
            live: null,
            editable: target("i2", "PREPARE_FOR_SUBMISSION", { id: "il2", attributes: sameAppInfoAttributes() }),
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
        writes = planPromotionalTextWrites(
          listing,
          {
            appStoreVersionLocalizations: {
              live: target("v1", "READY_FOR_DISTRIBUTION", {
                id: "vl1",
                attributes: { ...sameVersionAttributes(), promotionalText: "old", description: "old" },
              }),
              editable: null,
            },
            appInfoLocalizations: { live: null, editable: null },
          },
        );
      });

      it("公開中の版に、プロモーション用テキストだけを送ること", () => {
        assert.deepEqual(writes, [
          {
            method: "PATCH",
            path: "/v1/appStoreVersionLocalizations/vl1",
            body: {
              data: {
                type: "appStoreVersionLocalizations",
                id: "vl1",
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
          appStoreVersionLocalizations: {
            live: null,
            editable: target("v2", "PREPARE_FOR_SUBMISSION", { id: "vl2", attributes: sameVersionAttributes() }),
          },
          appInfoLocalizations: { live: null, editable: null },
        };
      });

      it("止まること", () => {
        assert.throws(() => planPromotionalTextWrites(listing, targets), ExpectedFailure);
      });
    });
  });
});
