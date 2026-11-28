// scripts/issue-map の、GitHub の Issue と PR から見取り図のページが使う欄を抜く形を確かめる
"use strict";

const assert = require("node:assert/strict");
const { describe, it, before } = require("node:test");
const { slim, closingIssues, ledgerItem } = require("./issue-map");

const rawWith = (fields) => ({
  number: 1110,
  title: "仕様: 考え方のページを置く",
  state: "open",
  labels: [{ name: "enhancement" }, { name: "ready-for-agent" }],
  milestone: null,
  closed_at: null,
  ...fields,
});

describe("Issue からページが使う欄を抜く", () => {
  describe("親も子も依存も無い、開いている Issue のとき", () => {
    let result;
    before(() => {
      result = slim(rawWith({}));
    });

    it("番号・題・状態・ラベルの名前を残し、版と子と依存は無いとすること", () => {
      assert.deepEqual(result, {
        n: 1110,
        title: "仕様: 考え方のページを置く",
        state: "open",
        labels: ["enhancement", "ready-for-agent"],
        milestone: null,
        closed: null,
        pr: false,
        subsTotal: 0,
        subsDone: 0,
        blocked: false,
      });
    });
  });

  describe("版のマイルストーンが付いているとき", () => {
    let result;
    before(() => {
      result = slim(rawWith({ milestone: { number: 2, title: "iOS 1.3.0" } }));
    });

    it("マイルストーンの名前を残すこと", () => {
      assert.equal(result.milestone, "iOS 1.3.0");
    });
  });

  describe("サブ Issue があるとき", () => {
    let result;
    before(() => {
      result = slim(rawWith({ sub_issues_summary: { total: 17, completed: 2, percent_completed: 11 } }));
    });

    it("子の数と、済んだ子の数を残すこと", () => {
      assert.deepEqual([result.subsTotal, result.subsDone], [17, 2]);
    });
  });

  describe("開いているブロック元があるとき", () => {
    let result;
    before(() => {
      result = slim(rawWith({ issue_dependencies_summary: { blocked_by: 1, total_blocked_by: 3, blocking: 0, total_blocking: 0 } }));
    });

    it("ブロックされているとすること", () => {
      assert.equal(result.blocked, true);
    });
  });

  describe("ブロック元が全部閉じているとき", () => {
    let result;
    before(() => {
      result = slim(rawWith({ issue_dependencies_summary: { blocked_by: 0, total_blocked_by: 3, blocking: 0, total_blocking: 0 } }));
    });

    it("ブロックされていないとすること", () => {
      assert.equal(result.blocked, false);
    });
  });

  describe("閉じた PR のとき", () => {
    let result;
    before(() => {
      result = slim(rawWith({ state: "closed", closed_at: "2026-11-28T04:59:21Z", pull_request: { merged_at: "2026-11-28T04:59:21Z" } }));
    });

    it("PR であることと、閉じた時刻を残すこと", () => {
      assert.deepEqual([result.pr, result.state, result.closed], [true, "closed", "2026-11-28T04:59:21Z"]);
    });
  });
});

describe("PR の本文から、閉じる Issue を読む", () => {
  describe("「Closes #番号」が2つあるとき", () => {
    let result;
    before(() => {
      result = closingIssues("## 何を変えたか\n\nCloses #1153\nfixes: #1154\n");
    });

    it("両方の番号を返すこと", () => {
      assert.deepEqual(result, [1153, 1154]);
    });
  });

  describe("同じ Issue を2回書いているとき", () => {
    let result;
    before(() => {
      result = closingIssues("Closes #1153\n\nResolves #1153");
    });

    it("番号を1つにまとめること", () => {
      assert.deepEqual(result, [1153]);
    });
  });

  describe("Issue に触れるだけで、閉じると書いていないとき", () => {
    let result;
    before(() => {
      result = closingIssues("#1145 の記録に沿って、ラベルの決まりを書く。PR #1148 に続く");
    });

    it("閉じる Issue は無いとすること", () => {
      assert.deepEqual(result, []);
    });
  });
});

describe("台帳の Issue から、ページが出す欄を読む", () => {
  const hypothesisWith = (fields) => ({ number: 12, title: "LP に「広告なし」をはっきり書く", state: "open", labels: [{ name: "hypothesis" }], body: "", ...fields });

  describe("題だけで、本文が無いとき", () => {
    let result;
    before(() => {
      result = ledgerItem(hypothesisWith({ body: null }));
    });

    it("やりたいものとし、ほかの欄は無いとすること", () => {
      assert.deepEqual(result, {
        n: 12,
        title: "LP に「広告なし」をはっきり書く",
        state: "want",
        changed: null,
        readOn: null,
        watch: null,
        work: [],
        result: null,
        next: null,
      });
    });
  });

  describe("測っている印があり、本文に変えた日・読む日・見るもの・公開の作業があるとき", () => {
    let result;
    before(() => {
      const body = "## 仮説\n\n言い切ると、検索と AI の答えに挙がる。\n\n- 変えた日: 2026-12-01\n- 読む日: 2026-12-22（3週）\n- 見るもの：検索と AI の答えに挙がるか\n- 公開の作業: gn-t-k/nu-tori#661 と #1105\n";
      result = ledgerItem(hypothesisWith({ labels: [{ name: "hypothesis" }, { name: "measuring" }], body }));
    });

    it("測っているものとし、日付は日付だけを、公開の作業は番号を読むこと", () => {
      assert.deepEqual(
        [result.state, result.changed, result.readOn, result.watch, result.work],
        ["measuring", "2026-12-01", "2026-12-22", "検索と AI の答えに挙がるか", [661, 1105]],
      );
    });
  });

  describe("閉じていて、結果と次があるとき", () => {
    let result;
    before(() => {
      result = ledgerItem(hypothesisWith({ state: "closed", labels: [{ name: "hypothesis" }, { name: "measuring" }], body: "- 結果: 効いた\n- 次: 説明文にも広げる\n" }));
    });

    it("答えが出たものとし、結果と次を読むこと", () => {
      assert.deepEqual([result.state, result.result, result.next], ["answered", "効いた", "説明文にも広げる"]);
    });
  });

  describe("欄の名前だけがあり、値がまだ空のとき", () => {
    let result;
    before(() => {
      result = ledgerItem(hypothesisWith({ body: "- 変えた日:\n- 読む日: \n- 見るもの:\n" }));
    });

    it("その欄は無いとし、次の行を値として読まないこと", () => {
      assert.deepEqual([result.changed, result.readOn, result.watch], [null, null, null]);
    });
  });
});
