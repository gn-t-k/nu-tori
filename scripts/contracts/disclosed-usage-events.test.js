"use strict";

const assert = require("node:assert/strict");
const { describe, it, before } = require("node:test");
const { findProblems } = require("./disclosed-usage-events.js");

const events = (names) => names.map((name) => `  | { name: "${name}"; count: number }\n`).join("");

describe("サーバーが送る出来事とプライバシーポリシーの一覧", () => {
  describe("一覧に無い出来事を送るとき", () => {
    let problems;
    before(() => {
      problems = findProblems(events(["meal_received", "weight_record_deleted"]), ["meal_received"]);
    });

    it("プライバシーポリシーに書いてから一覧に足すよう言うこと", () => {
      assert.match(problems.join(""), /weight_record_deleted がプライバシーポリシーに無い。.*privacy-page\.tsx の「利用状況」の段落/);
    });
  });

  describe("もう送らない出来事が一覧に残っているとき", () => {
    let problems;
    before(() => {
      problems = findProblems(events(["meal_received"]), ["meal_received", "goal_achieved"]);
    });

    it("プライバシーポリシーから消してから外すよう言うこと", () => {
      assert.match(problems.join(""), /goal_achieved はサーバーがもう送らない/);
    });
  });

  describe("出来事が読めないとき", () => {
    let problems;
    before(() => {
      problems = findProblems("export type UsageEvent = never;", []);
    });

    it("読み方を直すよう言うこと", () => {
      assert.match(problems.join(""), /読めない/);
    });
  });

  describe("そろっているとき", () => {
    let problems;
    before(() => {
      problems = findProblems(events(["meal_received"]), ["meal_received"]);
    });

    it("何も言わないこと", () => {
      assert.deepEqual(problems, []);
    });
  });
});
