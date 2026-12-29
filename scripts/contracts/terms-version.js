"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const SERVER = "server/src/terms-agreement/domain/terms-version.ts";
const IOS = "ios/NuToriCore/Sources/NuToriCore/TermsAgreement/TermsVersion.swift";

const check = (root) => findProblems(readFileSync(join(root, SERVER), "utf8"), readFileSync(join(root, IOS), "utf8"));

const findProblems = (server, ios) => {
  const versions = /const termsVersions = \[([^\]]*)\]/.exec(server)?.[1].match(/"[^"]*"/g)?.map((quoted) => quoted.slice(1, -1));
  const current = /export const currentTermsVersion: TermsVersion = "([^"]*)";/.exec(server)?.[1];
  const shown = /static let shownAtSignIn = "([^"]*)"/.exec(ios)?.[1];
  if (versions === undefined || current === undefined) {
    return [`${SERVER}: const termsVersions = [...] と export const currentTermsVersion: TermsVersion = "..."; が読めない（scripts/contracts/terms-version.js の読み方を直す）`];
  }
  if (shown === undefined) return [`${IOS}: static let shownAtSignIn = "..." が読めない（scripts/contracts/terms-version.js の読み方を直す）`];
  const problems = [];
  if (current !== versions[versions.length - 1]) {
    problems.push(`${SERVER}: currentTermsVersion（${current}）を termsVersions の末尾（${versions[versions.length - 1]}）にする。版は末尾に足して currentTermsVersion を書き換える`);
  }
  if (shown !== current) {
    problems.push(`${IOS}: shownAtSignIn（${shown}）をサーバーの currentTermsVersion（${current}）と同じ版にする。合わないと、サインインで新しい版への同意が残らない`);
  }
  return problems;
};

module.exports = {
  name: "サーバーを正本にする利用規約の版が、端末とサーバーで同じか",
  check,
  findProblems,
};
