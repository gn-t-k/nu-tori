"use strict";

const assert = require("node:assert/strict");
const { describe, it } = require("node:test");
const { updateTypeOf, failureTitle, failureIssuesOf } = require("./dependency-pr");

const metadata = (dependencies) =>
  `---\n${dependencies
    .map(
      ([name, type]) =>
        `- dependency-name: ${name}\n  dependency-version: 1.0.0\n` +
        (type ? `  update-type: version-update:semver-${type}\n` : "") +
        "  dependency-type: direct:production\n",
    )
    .join("")}...\n`;

const dependabotCommit = (message) => ({ author: { login: "dependabot[bot]" }, commit: { message } });

describe("Dependabot の PR の update-type", () => {
  it("メタデータの update-type のうち一番大きいものを返すこと", () => {
    assert.equal(updateTypeOf([dependabotCommit(metadata([["a", "patch"], ["b", "minor"]]))]), "minor");
  });

  it("major を含めば major を返すこと", () => {
    assert.equal(updateTypeOf([dependabotCommit(metadata([["a", "minor"], ["b", "major"]]))]), "major");
  });

  it("間接依存で update-type が無いとき、Bumps の行の版から決めること", () => {
    const message = `Bumps [x](https://example.com) from 1.2.3 to 1.3.0.\n${metadata([["x", null]])}`;
    assert.equal(updateTypeOf([dependabotCommit(message)]), "minor");
  });

  it("0.x の minor を major とみなすこと", () => {
    const message = `Bumps [x](https://example.com) from 0.2.3 to 0.3.0.\n${metadata([["x", null]])}`;
    assert.equal(updateTypeOf([dependabotCommit(message)]), "major");
  });

  it("Bumps の行の名前がメタデータと違えば unknown を返すこと", () => {
    const message = `Bumps [y](https://example.com) from 1.2.3 to 1.3.0.\n${metadata([["x", null]])}`;
    assert.equal(updateTypeOf([dependabotCommit(message)]), "unknown");
  });

  it("一部の依存にだけ update-type があれば unknown を返すこと", () => {
    assert.equal(updateTypeOf([dependabotCommit(metadata([["a", "patch"], ["b", null]]))]), "unknown");
  });

  it("Dependabot のコミットが無ければ unknown を返すこと", () => {
    const commit = { author: { login: "someone" }, commit: { message: metadata([["a", "patch"]]) } };
    assert.equal(updateTypeOf([commit]), "unknown");
  });
});

describe("依存の PR の check が落ちた Issue", () => {
  it("題の頭から PR の番号を読み戻せること", () => {
    const issues = [{ number: 5, title: `[セキュリティ] ${failureTitle(123)}（Bump x）`, pull_request: null }];
    assert.deepEqual(failureIssuesOf(issues), [{ issue: 5, pr: 123 }]);
  });

  it("PR と、ほかの題の Issue は挙げないこと", () => {
    const issues = [
      { number: 6, title: failureTitle(9), pull_request: {} },
      { number: 7, title: "main の ios-ui-test が落ちている", pull_request: null },
    ];
    assert.deepEqual(failureIssuesOf(issues), []);
  });
});
