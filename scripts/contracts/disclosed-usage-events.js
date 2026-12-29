"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const EVENTS = "server/src/domain/usage-event.ts";
const DISCLOSED = "site/src/pages/privacy-disclosed-usage-events.json";
const PRIVACY_PAGE = "site/src/pages/privacy-page.tsx";

const check = (root) => findProblems(readFileSync(join(root, EVENTS), "utf8"), JSON.parse(readFileSync(join(root, DISCLOSED), "utf8")));

const findProblems = (events, disclosed) => {
  const sent = [...events.matchAll(/name: "([a-z_]+)"/g)].map((match) => match[1]);
  if (sent.length === 0) return [`${EVENTS}: name: "..." の出来事が読めない（scripts/contracts/disclosed-usage-events.js の読み方を直す）`];
  const undisclosed = sent.filter((name) => !disclosed.includes(name));
  const stale = disclosed.filter((name) => !sent.includes(name));
  return [
    ...undisclosed.map(
      (name) =>
        `サーバーが送る出来事 ${name} がプライバシーポリシーに無い。${PRIVACY_PAGE} の「利用状況」の段落に送る中身を書いてから、${DISCLOSED} に名前を足す`,
    ),
    ...stale.map(
      (name) =>
        `${DISCLOSED} の ${name} はサーバーがもう送らない。${PRIVACY_PAGE} の「利用状況」の段落から消してから、名前を外す`,
    ),
  ];
};

module.exports = {
  name: "サーバーが送る利用状況の出来事が、プライバシーポリシーの一覧にあるか",
  check,
  findProblems,
};
