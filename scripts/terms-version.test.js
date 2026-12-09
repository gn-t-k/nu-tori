"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { join } = require("node:path");
const { describe, it } = require("node:test");
const { findProblems } = require("./terms-version");

const server = (versions, current) =>
  `const termsVersions = [${versions.map((version) => `"${version}"`).join(", ")}] as const;\nexport const currentTermsVersion: TermsVersion = "${current}";\n`;
const ios = (shown) => `public enum TermsVersion {\n    public static let shownAtSignIn = "${shown}"\n}\n`;

describe("利用規約の版のそろい", () => {
  it("今のリポジトリで通ること", () => {
    const result = spawnSync(process.execPath, [join(__dirname, "terms-version")], { encoding: "utf8" });
    assert.equal(result.stderr, "");
    assert.equal(result.status, 0);
  });

  it("アプリの版がサーバーの今の版と違えば落とすこと", () => {
    assert.match(findProblems(server(["1", "2"], "2"), ios("1")).join(""), /shownAtSignIn（1）をサーバーの currentTermsVersion（2）と同じ版にする/);
  });

  it("今の版が並びの末尾でなければ落とすこと", () => {
    assert.match(findProblems(server(["1", "2"], "1"), ios("1")).join(""), /currentTermsVersion（1）を termsVersions の末尾（2）にする/);
  });

  it("そろっていれば通ること", () => {
    assert.deepEqual(findProblems(server(["1", "2"], "2"), ios("2")), []);
  });
});
