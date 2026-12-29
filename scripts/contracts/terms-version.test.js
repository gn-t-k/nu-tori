"use strict";

const assert = require("node:assert/strict");
const { describe, it, before } = require("node:test");
const { findProblems } = require("./terms-version.js");

const server = (versions, current) =>
  `const termsVersions = [${versions.map((version) => `"${version}"`).join(", ")}] as const;\nexport const currentTermsVersion: TermsVersion = "${current}";\n`;
const ios = (shown) => `public enum TermsVersion {\n    public static let shownAtSignIn = "${shown}"\n}\n`;

describe("利用規約の版のそろい", () => {
  describe("アプリの版がサーバーの今の版と違うとき", () => {
    let problems;
    before(() => {
      problems = findProblems(server(["1", "2"], "2"), ios("1"));
    });

    it("アプリの版をサーバーの今の版にそろえるよう言うこと", () => {
      assert.match(problems.join(""), /shownAtSignIn（1）をサーバーの currentTermsVersion（2）と同じ版にする/);
    });
  });

  describe("今の版が並びの末尾でないとき", () => {
    let problems;
    before(() => {
      problems = findProblems(server(["1", "2"], "1"), ios("1"));
    });

    it("今の版を並びの末尾にするよう言うこと", () => {
      assert.match(problems.join(""), /currentTermsVersion（1）を termsVersions の末尾（2）にする/);
    });
  });

  describe("そろっているとき", () => {
    let problems;
    before(() => {
      problems = findProblems(server(["1", "2"], "2"), ios("2"));
    });

    it("何も言わないこと", () => {
      assert.deepEqual(problems, []);
    });
  });
});
