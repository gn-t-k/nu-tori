// scripts/issue-map の、GitHub の Issue と PR から見取り図のページが使う欄を抜く形を確かめる
"use strict";

const assert = require("node:assert/strict");
const { describe, it, beforeEach } = require("node:test");
const { slim, closingIssues, ledgerItem } = require("./issue-map");

describe("Issue と PR からページが使う欄を抜くこと", () => {
  const rawWith = (fields) => ({
    number: 1110,
    title: "仕様: 考え方のページを置く",
    state: "open",
    state_reason: null,
    labels: [{ name: "enhancement" }, { name: "ready-for-agent" }],
    milestone: null,
    closed_at: null,
    body: "",
    ...fields,
  });
  let raw;

  describe("親も子も依存も無い、開いている Issue のとき", () => {
    beforeEach(() => {
      raw = rawWith({});
    });

    it("番号・題・状態・ラベルの名前を残し、版と子と依存は無いとすること", () => {
      assert.deepEqual(slim(raw), {
        n: 1110,
        title: "仕様: 考え方のページを置く",
        state: "open",
        labels: ["enhancement", "ready-for-agent"],
        milestone: null,
        closed: null,
        landed: false,
        pr: false,
        subsTotal: 0,
        subsDone: 0,
        blocked: false,
      });
    });
  });

  describe("版のマイルストーンが付いているとき", () => {
    beforeEach(() => {
      raw = rawWith({ milestone: { number: 2, title: "iOS 1.3.0" } });
    });

    it("マイルストーンの名前を残すこと", () => {
      assert.equal(slim(raw).milestone, "iOS 1.3.0");
    });
  });

  describe("サブ Issue があるとき", () => {
    beforeEach(() => {
      raw = rawWith({ sub_issues_summary: { total: 17, completed: 2, percent_completed: 11 } });
    });

    it("子の数と、済んだ子の数を残すこと", () => {
      const { subsTotal, subsDone } = slim(raw);
      assert.deepEqual([subsTotal, subsDone], [17, 2]);
    });
  });

  describe("開いているブロック元があるとき", () => {
    beforeEach(() => {
      raw = rawWith({ issue_dependencies_summary: { blocked_by: 1, total_blocked_by: 3, blocking: 0, total_blocking: 0 } });
    });

    it("ブロックされているとすること", () => {
      assert.equal(slim(raw).blocked, true);
    });
  });

  describe("ブロック元が全部閉じているとき", () => {
    beforeEach(() => {
      raw = rawWith({ issue_dependencies_summary: { blocked_by: 0, total_blocked_by: 3, blocking: 0, total_blocking: 0 } });
    });

    it("ブロックされていないとすること", () => {
      assert.equal(slim(raw).blocked, false);
    });
  });

  describe("済んで閉じた Issue のとき", () => {
    beforeEach(() => {
      raw = rawWith({ state: "closed", state_reason: "completed", closed_at: "2026-11-28T04:59:21Z" });
    });

    it("main に入ったとし、閉じた時刻を残すこと", () => {
      const { landed, closed } = slim(raw);
      assert.deepEqual([landed, closed], [true, "2026-11-28T04:59:21Z"]);
    });
  });

  describe("対応しないと決めて閉じた Issue のとき", () => {
    beforeEach(() => {
      raw = rawWith({ state: "closed", state_reason: "not_planned", closed_at: "2026-11-28T04:59:21Z" });
    });

    it("main に入っていないとすること", () => {
      assert.equal(slim(raw).landed, false);
    });
  });

  describe("重複として閉じた Issue のとき", () => {
    beforeEach(() => {
      raw = rawWith({ state: "closed", state_reason: "duplicate", closed_at: "2026-11-28T04:59:21Z" });
    });

    it("main に入っていないとすること", () => {
      assert.equal(slim(raw).landed, false);
    });
  });

  describe("merge された PR のとき", () => {
    beforeEach(() => {
      raw = rawWith({ state: "closed", closed_at: "2026-11-28T04:59:21Z", draft: false, body: "Closes #1133", pull_request: { merged_at: "2026-11-28T04:59:21Z" } });
    });

    it("PR であることと、main に入ったことと、閉じる Issue を残すこと", () => {
      const { pr, landed, closes } = slim(raw);
      assert.deepEqual([pr, landed, closes], [true, true, [1133]]);
    });
  });

  describe("merge せずに閉じた PR のとき", () => {
    beforeEach(() => {
      raw = rawWith({ state: "closed", closed_at: "2026-11-28T04:59:21Z", draft: false, pull_request: { merged_at: null } });
    });

    it("main に入っていないとすること", () => {
      assert.equal(slim(raw).landed, false);
    });
  });

  describe("開いている下書きの PR のとき", () => {
    beforeEach(() => {
      raw = rawWith({ draft: true, body: null, pull_request: { merged_at: null } });
    });

    it("下書きであることを残し、閉じる Issue は無いとすること", () => {
      const { draft, closes } = slim(raw);
      assert.deepEqual([draft, closes], [true, []]);
    });
  });
});

describe("PR の本文から、閉じる Issue を読むこと", () => {
  let body;

  describe("「Closes #番号」が2つあるとき", () => {
    beforeEach(() => {
      body = "## 何を変えたか\n\nCloses #1153\nfixes: #1154\n";
    });

    it("両方の番号を返すこと", () => {
      assert.deepEqual(closingIssues(body), [1153, 1154]);
    });
  });

  describe("同じ Issue を2回書いているとき", () => {
    beforeEach(() => {
      body = "Closes #1153\n\nResolves #1153";
    });

    it("番号を1つにまとめること", () => {
      assert.deepEqual(closingIssues(body), [1153]);
    });
  });

  describe("Issue に触れるだけで、閉じると書いていないとき", () => {
    beforeEach(() => {
      body = "#1145 の記録に沿って、ラベルの決まりを書く。PR #1148 に続く";
    });

    it("閉じる Issue は無いとすること", () => {
      assert.deepEqual(closingIssues(body), []);
    });
  });
});

describe("台帳の Issue から、ページが出す欄を読むこと", () => {
  const hypothesisWith = (fields) => ({ number: 12, title: "見本の仮説", state: "open", labels: [{ name: "hypothesis" }], body: "", ...fields });
  let raw;

  describe("題だけで、本文が無いとき", () => {
    beforeEach(() => {
      raw = hypothesisWith({ body: null });
    });

    it("やりたいものとし、ほかの欄は無いとすること", () => {
      assert.deepEqual(ledgerItem(raw), {
        n: 12,
        title: "見本の仮説",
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
    beforeEach(() => {
      const body = "## 仮説\n\n見本の文。\n\n- 変えた日: 2026-12-01\n- 読む日: 2026-12-22（3週）\n- 見るもの：見本の数字\n- 公開の作業: gn-t-k/nu-tori#661 と #1105\n";
      raw = hypothesisWith({ labels: [{ name: "hypothesis" }, { name: "measuring" }], body });
    });

    it("測っているものとし、日付は日付だけを、公開の作業は番号を読むこと", () => {
      const { state, changed, readOn, watch, work } = ledgerItem(raw);
      assert.deepEqual([state, changed, readOn, watch, work], ["measuring", "2026-12-01", "2026-12-22", "見本の数字", [661, 1105]]);
    });
  });

  describe("閉じていて、結果と次があるとき", () => {
    beforeEach(() => {
      raw = hypothesisWith({ state: "closed", labels: [{ name: "hypothesis" }, { name: "measuring" }], body: "- 結果: 見本の結果\n- 次: 見本の次の一手\n" });
    });

    it("答えが出たものとし、結果と次を読むこと", () => {
      const { state, result, next } = ledgerItem(raw);
      assert.deepEqual([state, result, next], ["answered", "見本の結果", "見本の次の一手"]);
    });
  });

  describe("欄の名前だけがあり、値がまだ空のとき", () => {
    beforeEach(() => {
      raw = hypothesisWith({ body: "- 変えた日:\n- 読む日: \n- 見るもの:\n" });
    });

    it("その欄は無いとし、次の行を値として読まないこと", () => {
      const { changed, readOn, watch } = ledgerItem(raw);
      assert.deepEqual([changed, readOn, watch], [null, null, null]);
    });
  });
});
